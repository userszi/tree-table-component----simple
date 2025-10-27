"use client"

import { useState, useEffect, useRef } from "react"
import { TreeNode } from "@/types/tree-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FileText, Image, Plus, Minus } from "lucide-react"

interface MindMapProps {
  data: TreeNode
  onNodeClick?: (node: TreeNode) => void
  onPdfReferenceClick?: (reference: any) => void
  onImageClick?: (image: any) => void
  onAddNote?: (nodeId: string) => void
}

interface NodePosition {
  x: number
  y: number
  width: number
  height: number
}

export default function MindMap({ 
  data, 
  onNodeClick, 
  onPdfReferenceClick, 
  onImageClick, 
  onAddNote 
}: MindMapProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [nodePositions, setNodePositions] = useState<Map<string, NodePosition>>(new Map())
  const [dimensions, setDimensions] = useState({ width: 1600, height: 1000 })
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [tooltip, setTooltip] = useState<{ node: TreeNode; x: number; y: number } | null>(null)
  const [layoutDirection, setLayoutDirection] = useState<"horizontal" | "vertical">("vertical")
  const [isDraggingNode, setIsDraggingNode] = useState(false)
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [customPositions, setCustomPositions] = useState<Map<string, { x: number; y: number }>>(new Map())

  // 初始化时展开所有节点
  useEffect(() => {
    const getAllNodeIds = (node: TreeNode): string[] => {
      const ids = [node.id]
      if (node.children) {
        node.children.forEach(child => {
          ids.push(...getAllNodeIds(child))
        })
      }
      return ids
    }
    
    if (data) {
      setExpandedNodes(new Set(getAllNodeIds(data)))
    }
  }, [data])

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      if (svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect()
        setDimensions({ 
          width: Math.max(rect.width || 1600, 1600), 
          height: Math.max(rect.height || 1000, 1000) 
        })
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // 两阶段布局算法：先计算子节点，再居中对齐父节点
  useEffect(() => {
    const positions = new Map<string, NodePosition>()
    
    const nodeWidth = 280
    const nodeHeight = 140
    const levelSpacing = layoutDirection === "horizontal" ? 250 : 350
    const siblingSpacing = layoutDirection === "horizontal" ? 320 : 200

    // 冲突检测函数
    const checkCollision = (newPos: NodePosition, existingPositions: Map<string, NodePosition>, excludeId?: string) => {
      for (const [id, pos] of existingPositions) {
        if (excludeId && id === excludeId) continue
        
        // 检查矩形重叠
        const overlapX = newPos.x < pos.x + pos.width && newPos.x + newPos.width > pos.x
        const overlapY = newPos.y < pos.y + pos.height && newPos.y + newPos.height > pos.y
        
        if (overlapX && overlapY) {
          return { hasCollision: true, collidingWith: pos, collidingId: id }
        }
      }
      return { hasCollision: false }
    }

    // 调整位置避免冲突
    const adjustPosition = (pos: NodePosition, collidingPos: NodePosition, layoutDirection: string) => {
      if (layoutDirection === "horizontal") {
        // 横向布局：垂直调整
        const overlap = Math.min(pos.y + pos.height, collidingPos.y + collidingPos.height) - Math.max(pos.y, collidingPos.y)
        if (overlap > 0) {
          // 向下移动
          pos.y = collidingPos.y + collidingPos.height + 10
        }
      } else {
        // 纵向布局：垂直调整
        const overlap = Math.min(pos.y + pos.height, collidingPos.y + collidingPos.height) - Math.max(pos.y, collidingPos.y)
        if (overlap > 0) {
          // 向下移动
          pos.y = collidingPos.y + collidingPos.height + 10
        }
      }
      return pos
    }

    // 第一阶段：计算所有节点的初始位置
    const calculateInitialPositions = (node: TreeNode, level: number = 0, siblingIndex: number = 0, parentX: number = 0, parentY: number = 0) => {
      if (!expandedNodes.has(node.id)) return

      let x, y

      if (layoutDirection === "horizontal") {
        // 横向布局：根节点在中间，子节点向左右展开
        y = level * levelSpacing + 50
        
        if (level === 0) {
          x = dimensions.width / 2 - nodeWidth / 2
        } else {
          const siblingsCount = node.children?.length || 1
          const totalWidth = (siblingsCount - 1) * siblingSpacing
          x = parentX - totalWidth / 2 + siblingIndex * siblingSpacing
        }
      } else {
        // 纵向布局：根节点在左侧，子节点向右展开
        x = level * levelSpacing + 50
        
        if (level === 0) {
          y = dimensions.height / 2 - nodeHeight / 2
        } else {
          const siblingsCount = node.children?.length || 1
          const totalHeight = (siblingsCount - 1) * siblingSpacing
          y = parentY - totalHeight / 2 + siblingIndex * siblingSpacing
        }
      }

      // 检查是否有自定义位置
      const customPos = customPositions.get(node.id)
      if (customPos) {
        x = customPos.x
        y = customPos.y
      }

      const nodePos: NodePosition = { x, y, width: nodeWidth, height: nodeHeight }

      // 冲突检测和调整
      let adjustedPos = { ...nodePos }
      let hasCollision = true
      let attempts = 0
      const maxAttempts = 10

      while (hasCollision && attempts < maxAttempts) {
        const collision = checkCollision(adjustedPos, positions, node.id)
        if (collision.hasCollision) {
          adjustedPos = adjustPosition(adjustedPos, collision.collidingWith!, layoutDirection)
          attempts++
        } else {
          hasCollision = false
        }
      }

      positions.set(node.id, adjustedPos)

      // 递归处理子节点
      if (node.children && expandedNodes.has(node.id)) {
        node.children.forEach((child, index) => {
          calculateInitialPositions(child, level + 1, index, adjustedPos.x, adjustedPos.y)
        })
      }
    }

    // 第二阶段：调整父节点位置，使其与子节点垂直居中对齐
    const adjustParentPositions = (node: TreeNode) => {
      if (!expandedNodes.has(node.id)) return

      // 检查是否有自定义位置，如果有则跳过调整
      const customPos = customPositions.get(node.id)
      if (customPos) {
        // 如果有自定义位置，递归处理子节点
        if (node.children && expandedNodes.has(node.id)) {
          node.children.forEach(child => adjustParentPositions(child))
        }
        return
      }

      // 获取所有展开的子节点
      const children = node.children?.filter(child => expandedNodes.has(child.id)) || []
      
      if (children.length > 0) {
        // 计算子节点的垂直范围
        const childPositions = children.map(child => positions.get(child.id)).filter(Boolean) as NodePosition[]
        
        if (childPositions.length > 0) {
          const childYs = childPositions.map(pos => pos.y)
          const childHeights = childPositions.map(pos => pos.height)
          const minChildY = Math.min(...childYs)
          const maxChildY = Math.max(...childYs.map((y, i) => y + childHeights[i]))
          
          // 计算父节点应该的垂直位置（居中对齐子节点）
          const parentY = minChildY + (maxChildY - minChildY) / 2 - nodeHeight / 2
          
          // 更新父节点位置
          const currentPos = positions.get(node.id)
          if (currentPos) {
            positions.set(node.id, { ...currentPos, y: parentY })
          }
        }
      }

      // 递归处理子节点
      if (node.children && expandedNodes.has(node.id)) {
        node.children.forEach(child => adjustParentPositions(child))
      }
    }

    // 执行两阶段布局
    calculateInitialPositions(data)
    adjustParentPositions(data)
    
    setNodePositions(positions)
  }, [data, expandedNodes, dimensions, layoutDirection, customPositions])

  const toggleNode = (nodeId: string) => {
    setExpandedNodes(prev => {
      const newSet = new Set(prev)
      if (newSet.has(nodeId)) {
        newSet.delete(nodeId)
      } else {
        newSet.add(nodeId)
      }
      return newSet
    })
  }

  const expandAll = () => {
    const getAllNodeIds = (node: TreeNode): string[] => {
      const ids = [node.id]
      if (node.children) {
        node.children.forEach(child => {
          ids.push(...getAllNodeIds(child))
        })
      }
      return ids
    }
    setExpandedNodes(new Set(getAllNodeIds(data)))
  }

  const collapseAll = () => {
    setExpandedNodes(new Set([data.id]))
  }

  // 拖拽处理
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === svgRef.current || (e.target as Element).tagName === 'rect') {
      setIsDragging(true)
      setDragStart({ x: e.clientX - transform.x, y: e.clientY - transform.y })
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setTransform({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
        scale: transform.scale
      })
    } else if (isDraggingNode) {
      handleNodeMouseMove(e)
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
    handleNodeMouseUp()
  }

  // 缩放处理
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const scaleFactor = e.deltaY > 0 ? 0.9 : 1.1
    const newScale = Math.max(0.1, Math.min(3, transform.scale * scaleFactor))
    
    // 计算鼠标位置相对于SVG的坐标
    const rect = svgRef.current?.getBoundingClientRect()
    if (rect) {
      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top
      
      // 计算缩放中心点
      const scaleCenterX = mouseX - transform.x
      const scaleCenterY = mouseY - transform.y
      
      setTransform({
        x: transform.x - (scaleCenterX * (newScale - transform.scale)),
        y: transform.y - (scaleCenterY * (newScale - transform.scale)),
        scale: newScale
      })
    }
  }

  // 重置视图
  const resetView = () => {
    setTransform({ x: 0, y: 0, scale: 1 })
    setCustomPositions(new Map()) // 清除所有自定义位置
  }

  // Tooltip处理
  const showTooltip = (node: TreeNode, event: React.MouseEvent) => {
    if (node.description) {
      const rect = svgRef.current?.getBoundingClientRect()
      if (rect) {
        const x = event.clientX - rect.left
        const y = event.clientY - rect.top
        
        // 确保tooltip不会超出容器边界
        const tooltipWidth = 320 // max-w-md
        const tooltipHeight = 200 // 估算高度
        
        let adjustedX = x + 10
        let adjustedY = y - 10
        
        // 如果会超出右边界，则向左显示
        if (adjustedX + tooltipWidth > rect.width) {
          adjustedX = x - tooltipWidth - 10
        }
        
        // 如果会超出上边界，则向下显示
        if (adjustedY - tooltipHeight < 0) {
          adjustedY = y + 10
        }
        
        setTooltip({
          node,
          x: adjustedX,
          y: adjustedY
        })
      }
    }
  }

  const hideTooltip = () => {
    setTooltip(null)
  }

  // 节点拖动处理
  const handleNodeMouseDown = (nodeId: string, event: React.MouseEvent) => {
    event.stopPropagation()
    setIsDraggingNode(true)
    setDraggedNodeId(nodeId)
    
    const rect = svgRef.current?.getBoundingClientRect()
    if (rect) {
      const nodePos = nodePositions.get(nodeId)
      if (nodePos) {
        const mouseX = event.clientX - rect.left
        const mouseY = event.clientY - rect.top
        
        // 计算鼠标相对于节点中心的偏移
        setDragOffset({
          x: mouseX - (nodePos.x + transform.x) * transform.scale,
          y: mouseY - (nodePos.y + transform.y) * transform.scale
        })
      }
    }
  }

  const handleNodeMouseMove = (event: React.MouseEvent) => {
    if (isDraggingNode && draggedNodeId) {
      const rect = svgRef.current?.getBoundingClientRect()
      if (rect) {
        const mouseX = event.clientX - rect.left
        const mouseY = event.clientY - rect.top
        
        // 计算新的节点位置
        const newX = (mouseX - dragOffset.x) / transform.scale - transform.x
        const newY = (mouseY - dragOffset.y) / transform.scale - transform.y
        
        // 更新自定义位置
        setCustomPositions(prev => {
          const newMap = new Map(prev)
          newMap.set(draggedNodeId, { x: newX, y: newY })
          return newMap
        })
      }
    }
  }

  const handleNodeMouseUp = () => {
    setIsDraggingNode(false)
    setDraggedNodeId(null)
    setDragOffset({ x: 0, y: 0 })
  }

  const getNodeColor = (node: TreeNode) => {
    switch (node.type) {
      case "opportunity":
        return "#10b981" // green-500
      case "risk":
        return "#ef4444" // red-500
      case "mark":
        return "#f59e0b" // amber-500
      case "forecast":
        return "#3b82f6" // blue-500
      case "company":
        return "#8b5cf6" // purple-500
      default:
        return "#6b7280" // gray-500
    }
  }

  const getNodeGradient = (node: TreeNode) => {
    const color = getNodeColor(node)
    return `linear-gradient(135deg, ${color}20, ${color}10)`
  }

  const findNodeById = (node: TreeNode, id: string): TreeNode | null => {
    if (node.id === id) return node
    if (node.children) {
      for (const child of node.children) {
        const found = findNodeById(child, id)
        if (found) return found
      }
    }
    return null
  }

  const getNodeIcon = (node: TreeNode) => {
    switch (node.type) {
      case "opportunity":
        return <Plus className="h-4 w-4" />
      case "risk":
        return <Minus className="h-4 w-4" />
      case "mark":
        return <div className="h-4 w-4 rounded-full bg-amber-500" />
      case "forecast":
        return <div className="h-4 w-4 rounded-full bg-blue-500" />
      default:
        return <div className="h-4 w-4 rounded-full bg-gray-400" />
    }
  }

  const renderConnections = () => {
    const connections: JSX.Element[] = []
    
    const addConnections = (node: TreeNode) => {
      if (!node.children || !expandedNodes.has(node.id)) return
      
      const parentPos = nodePositions.get(node.id)
      if (!parentPos) return

        node.children.forEach(child => {
          const childPos = nodePositions.get(child.id)
          if (childPos && expandedNodes.has(child.id)) {
            let x1, y1, x2, y2
            
            if (layoutDirection === "horizontal") {
              // 横向布局：从父节点底部连接到子节点顶部
              x1 = parentPos.x + parentPos.width / 2
              y1 = parentPos.y + parentPos.height
              x2 = childPos.x + childPos.width / 2
              y2 = childPos.y
            } else {
              // 纵向布局：从父节点右侧连接到子节点左侧
              x1 = parentPos.x + parentPos.width
              y1 = parentPos.y + parentPos.height / 2
              x2 = childPos.x
              y2 = childPos.y + childPos.height / 2
            }
            
            connections.push(
              <line
                key={`${node.id}-${child.id}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#94a3b8"
                strokeWidth="2"
                strokeDasharray="5,5"
                markerEnd="url(#arrowhead)"
                className="animate-pulse"
              />
            )
          }
          addConnections(child)
        })
    }

    addConnections(data)
    return connections
  }

  const renderNodes = () => {
    const nodes: JSX.Element[] = []
    
    const addNodes = (node: TreeNode) => {
      if (!expandedNodes.has(node.id)) return
      
      const pos = nodePositions.get(node.id)
      if (!pos) return

      const hasChildren = node.children && node.children.length > 0
      const isExpanded = expandedNodes.has(node.id)
      const nodeColor = getNodeColor(node)

      nodes.push(
        <g key={node.id}>
          {/* 节点阴影 */}
          <rect
            x={pos.x + 2}
            y={pos.y + 2}
            width={pos.width}
            height={pos.height}
            rx="8"
            fill="rgba(0,0,0,0.1)"
            className="pointer-events-none"
          />
          
          {/* 节点背景 */}
          <rect
            x={pos.x}
            y={pos.y}
            width={pos.width}
            height={pos.height}
            rx="8"
            fill="white"
            stroke={nodeColor}
            strokeWidth="2"
            className={`cursor-pointer hover:shadow-lg transition-all duration-200 ${isDraggingNode && draggedNodeId === node.id ? 'opacity-80' : ''}`}
            onMouseDown={(e) => handleNodeMouseDown(node.id, e)}
            onClick={() => {
              if (hasChildren) {
                toggleNode(node.id)
              }
              if (onNodeClick) {
                onNodeClick(node)
              }
            }}
          />
          
          {/* 节点渐变背景 */}
          <rect
            x={pos.x + 1}
            y={pos.y + 1}
            width={pos.width - 2}
            height={pos.height - 2}
            rx="7"
            fill={`url(#gradient-${node.id})`}
            className="pointer-events-none"
          />
          
          {/* 节点内容 */}
          <foreignObject
            x={pos.x + 8}
            y={pos.y + 8}
            width={pos.width - 16}
            height={pos.height - 16}
          >
            <div className="h-full flex flex-col justify-center">
              <div className="flex items-start gap-2 mb-1">
                <div className="flex-shrink-0 mt-0.5">
                  {getNodeIcon(node)}
                </div>
                <span className="font-medium text-sm leading-tight break-words flex-1">{node.name}</span>
              </div>
              
              <Badge 
                variant="outline" 
                className="text-xs w-fit"
                style={{ borderColor: nodeColor, color: nodeColor }}
              >
                {node.type}
              </Badge>
              
              {/* PDF引用 */}
              {node.pdfReferences && node.pdfReferences.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {node.pdfReferences.slice(0, 2).map((ref, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      className="h-4 px-1 py-0 text-xs"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (onPdfReferenceClick) {
                          onPdfReferenceClick(ref)
                        }
                      }}
                    >
                      <FileText className="h-2 w-2 mr-1" />
                      {ref.tableId}
                    </Button>
                  ))}
                </div>
              )}
              
              {/* 图片引用 */}
              {node.images && node.images.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {node.images.slice(0, 2).map((img, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      className="h-4 px-1 py-0 text-xs"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (onImageClick) {
                          onImageClick(img)
                        }
                      }}
                    >
                      <Image className="h-2 w-2 mr-1" />
                      {img.name}
                    </Button>
                  ))}
                </div>
              )}
              
              {/* 详细按钮 - 所有有description的节点都显示 */}
              {node.description && (
                <div className="mt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 py-0 text-xs bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700"
                    onClick={(e) => {
                      e.stopPropagation()
                      showTooltip(node, e)
                    }}
                  >
                    详细
                  </Button>
                </div>
              )}
            </div>
          </foreignObject>
          
          {/* 展开折叠按钮 - 只对有子节点的节点显示 */}
          {node.children && node.children.length > 0 && (
            <g
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation()
                toggleNode(node.id)
              }}
            >
              <circle
                cx={pos.x + pos.width - 15}
                cy={pos.y + 15}
                r="8"
                fill="white"
                stroke="#d1d5db"
                className="hover:stroke-blue-500 transition-colors"
              />
              <text
                x={pos.x + pos.width - 15}
                y={pos.y + 19}
                textAnchor="middle"
                fontSize="10"
                fill="#6b7280"
                className="pointer-events-none"
              >
                {expandedNodes.has(node.id) ? "−" : "+"}
              </text>
            </g>
          )}
        </g>
      )

      // 递归渲染子节点
      if (node.children) {
        node.children.forEach(child => addNodes(child))
      }
    }

    addNodes(data)
    return nodes
  }

  if (!data) return null

  return (
    <div className="w-full h-full border rounded-lg overflow-hidden bg-gray-50 relative">
      {/* 控制按钮 */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={expandAll}
          className="bg-white shadow-sm"
        >
          全部展开
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={collapseAll}
          className="bg-white shadow-sm"
        >
          全部收起
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={resetView}
          className="bg-white shadow-sm"
        >
          重置视图
        </Button>
        <div className="bg-white shadow-sm px-3 py-1 rounded-md text-xs text-gray-600">
          {Math.round(transform.scale * 100)}%
        </div>
      </div>
      
      <svg
        ref={svgRef}
        width="100%"
        height="800"
        viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onClick={hideTooltip}
        style={{ userSelect: 'none' }}
      >
        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
        {/* 定义箭头标记和渐变 */}
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon
              points="0 0, 10 3.5, 0 7"
              fill="#d1d5db"
            />
          </marker>
          
          {/* 为每个节点定义渐变 */}
          {Array.from(nodePositions.keys()).map(nodeId => {
            const node = findNodeById(data, nodeId)
            if (!node) return null
            const color = getNodeColor(node)
            return (
              <linearGradient key={`gradient-${nodeId}`} id={`gradient-${nodeId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={`${color}20`} />
                <stop offset="100%" stopColor={`${color}10`} />
              </linearGradient>
            )
          })}
        </defs>
        
        {/* 渲染连接线 */}
        {renderConnections()}
        
        {/* 渲染节点 */}
        {renderNodes()}
        </g>
      </svg>
      
      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute z-20 bg-white border border-gray-200 rounded-lg shadow-lg p-4 max-w-md pointer-events-none"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            transform: tooltip.y < 200 ? 'translateY(0)' : 'translateY(-100%)'
          }}
        >
          <div className="text-sm font-medium text-gray-900 mb-2">
            {tooltip.node.name}
          </div>
          <div className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">
            {tooltip.node.description}
          </div>
          {/* 箭头 */}
          <div 
            className="absolute w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-white"
            style={{
              bottom: tooltip.y < 200 ? '-4px' : 'auto',
              top: tooltip.y < 200 ? 'auto' : '-4px',
              left: '16px',
              transform: tooltip.y < 200 ? 'none' : 'rotate(180deg)'
            }}
          ></div>
        </div>
      )}
    </div>
  )
}
