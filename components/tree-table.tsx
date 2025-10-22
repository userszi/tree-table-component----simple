"use client"

import { useState, useEffect } from "react"
import { ChevronDown, ChevronRight, FileText, Image, Plus, Minus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TreeNode } from "@/types/tree-table"

interface TreeTableProps {
  data: TreeNode
  onNodeClick?: (node: TreeNode) => void
  onPdfReferenceClick?: (reference: any) => void
  onImageClick?: (image: any) => void
  onAddNote?: (nodeId: string) => void
}

export default function TreeTable({ 
  data, 
  onNodeClick, 
  onPdfReferenceClick, 
  onImageClick, 
  onAddNote 
}: TreeTableProps) {
  // 初始化时收集所有节点ID，使所有节点默认展开
  const getAllNodeIds = (node: TreeNode): string[] => {
    const ids = [node.id]
    if (node.children) {
      node.children.forEach(child => {
        ids.push(...getAllNodeIds(child))
      })
    }
    return ids
  }
  
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(
    data ? new Set(getAllNodeIds(data)) : new Set()
  )
  
  // 当数据更新时，重新展开所有节点
  useEffect(() => {
    if (data) {
      setExpandedNodes(new Set(getAllNodeIds(data)))
    }
  }, [data])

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

  const getNodeIcon = (node: TreeNode) => {
    const isExpanded = expandedNodes.has(node.id)
    const hasChildren = node.children && node.children.length > 0
    
    if (hasChildren) {
      return isExpanded ? 
        <ChevronDown className="h-4 w-4 text-gray-500" /> : 
        <ChevronRight className="h-4 w-4 text-gray-500" />
    }
    
    switch (node.type) {
      case "opportunity":
        return <Plus className="h-4 w-4 text-green-500" />
      case "risk":
        return <Minus className="h-4 w-4 text-red-500" />
      case "mark":
        return <div className="h-4 w-4 rounded-full bg-amber-500" />
      case "forecast":
        return <div className="h-4 w-4 rounded-full bg-blue-500" />
      default:
        return <div className="h-4 w-4 rounded-full bg-gray-400" />
    }
  }

  const getNodeColor = (node: TreeNode) => {
    switch (node.type) {
      case "opportunity":
        return "border-l-green-500 bg-green-50"
      case "risk":
        return "border-l-red-500 bg-red-50"
      case "mark":
        return "border-l-amber-500 bg-amber-50"
      case "forecast":
        return "border-l-blue-500 bg-blue-50"
      case "company":
        return "border-l-purple-500 bg-purple-50"
      default:
        return "border-l-gray-500 bg-gray-50"
    }
  }

  const renderTreeNode = (node: TreeNode, level: number = 0) => {
    const isExpanded = expandedNodes.has(node.id)
    const hasChildren = node.children && node.children.length > 0
    const indent = level * 20
    
    return (
      <div key={node.id} className="w-full">
        <div 
          className={`flex items-start gap-2 p-3 border-l-4 hover:bg-opacity-80 transition-colors cursor-pointer ${getNodeColor(node)}`}
          style={{ marginLeft: `${indent}px` }}
          onClick={() => {
            if (hasChildren) {
              toggleNode(node.id)
            }
            if (onNodeClick) {
              onNodeClick(node)
            }
          }}
        >
          <div className="flex-shrink-0 mt-0.5">
            {getNodeIcon(node)}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-medium text-sm">{node.name}</h3>
              <Badge variant="outline" className="text-xs">
                {node.type}
              </Badge>
            </div>
            
            {node.description && (
              <div className="text-xs text-gray-600 whitespace-pre-line mb-2">
                {node.description}
              </div>
            )}
            
            {/* PDF引用 */}
            {node.pdfReferences && node.pdfReferences.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {node.pdfReferences.map((ref, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 py-0 text-xs"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (onPdfReferenceClick) {
                        onPdfReferenceClick(ref)
                      }
                    }}
                  >
                    <FileText className="h-3 w-3 mr-1" />
                    {ref.tableId}
                  </Button>
                ))}
              </div>
            )}
            
            {/* 图片引用 */}
            {node.images && node.images.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {node.images.map((img, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 py-0 text-xs"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (onImageClick) {
                        onImageClick(img)
                      }
                    }}
                  >
                    <Image className="h-3 w-3 mr-1" />
                    {img.name}
                  </Button>
                ))}
              </div>
            )}
            
            {/* 用户备注 */}
            {node.userNote && (
              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
                <strong>备注:</strong> {node.userNote}
              </div>
            )}
          </div>
          
          {/* 添加备注按钮 */}
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 opacity-0 hover:opacity-100 transition-opacity"
            onClick={(e) => {
              e.stopPropagation()
              if (onAddNote) {
                onAddNote(node.id)
              }
            }}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        
        {/* 子节点 */}
        {isExpanded && hasChildren && (
          <div className="mt-1">
            {node.children?.map(child => renderTreeNode(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="w-full">
      <div className="border rounded-lg overflow-hidden">
        <div className="max-h-[600px] overflow-y-auto">
          {renderTreeNode(data)}
        </div>
      </div>
    </div>
  )
}