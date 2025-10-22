"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { 
  ChevronDown, 
  ChevronRight, 
  CheckCircle, 
  Clock, 
  Loader2, 
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Code,
  FileText,
  PlayCircle,
  StopCircle
} from "lucide-react"
import { TimelineEvent, TimelineNode, TimelineNodeStatus } from "@/types/timeline"

interface TimelineProps {
  events: TimelineEvent[]
  nodes?: TimelineNode[]
  isActive?: boolean
  showRawData?: boolean
  maxHeight?: string
  className?: string
}

export default function Timeline({ 
  events, 
  nodes = [], 
  isActive = false, 
  showRawData = false,
  maxHeight = "400px",
  className = ""
}: TimelineProps) {
  const [expanded, setExpanded] = useState(true)
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [showRaw, setShowRaw] = useState(showRawData)
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent | null>(null)

  // 获取事件类型图标
  const getEventIcon = (type: string, status?: string) => {
    if (type.includes("_start")) {
      return <PlayCircle className="h-4 w-4 text-blue-500" />
    } else if (type.includes("_end")) {
      return <StopCircle className="h-4 w-4 text-green-500" />
    } else if (type.includes("error")) {
      return <AlertCircle className="h-4 w-4 text-red-500" />
    } else {
      return <Clock className="h-4 w-4 text-gray-500" />
    }
  }

  // 获取节点状态图标
  const getNodeStatusIcon = (status: TimelineNodeStatus) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "processing":
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />
      case "pending":
      default:
        return <Clock className="h-4 w-4 text-gray-400" />
    }
  }

  // 获取节点状态标签
  const getNodeStatusBadge = (status: TimelineNodeStatus) => {
    switch (status) {
      case "completed":
        return <Badge variant="default" className="bg-green-100 text-green-800">完成</Badge>
      case "processing":
        return <Badge variant="default" className="bg-blue-100 text-blue-800">处理中</Badge>
      case "error":
        return <Badge variant="destructive">错误</Badge>
      case "warning":
        return <Badge variant="default" className="bg-yellow-100 text-yellow-800">警告</Badge>
      case "pending":
      default:
        return <Badge variant="secondary">等待中</Badge>
    }
  }

  // 格式化持续时间
  const formatDuration = (duration?: number) => {
    if (!duration) return ""
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(2)}s`
  }

  // 格式化时间戳
  const formatTimestamp = (timestamp: string) => {
    try {
      const date = new Date(timestamp)
      return date.toLocaleTimeString()
    } catch {
      return timestamp
    }
  }

  // 切换节点展开状态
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

  // 渲染时间线节点
  const renderTimelineNode = (node: TimelineNode, level: number = 0) => {
    const isExpanded = expandedNodes.has(node.id)
    const hasChildren = node.children && node.children.length > 0
    const indent = level * 24

    return (
      <div key={node.id} className="w-full">
        <div 
          className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
          style={{ marginLeft: `${indent}px` }}
          onClick={() => {
            if (hasChildren) {
              toggleNode(node.id)
            }
          }}
        >
          <div className="flex-shrink-0 mt-0.5">
            {hasChildren ? (
              isExpanded ? 
                <ChevronDown className="h-4 w-4 text-gray-500" /> : 
                <ChevronRight className="h-4 w-4 text-gray-500" />
            ) : (
              getNodeStatusIcon(node.status)
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <div className="font-medium text-sm">{node.name}</div>
              <div className="flex items-center gap-2">
                {node.duration && (
                  <span className="text-xs text-muted-foreground">
                    {formatDuration(node.duration)}
                  </span>
                )}
                {getNodeStatusBadge(node.status)}
              </div>
            </div>
            
            {node.startTime && (
              <div className="text-xs text-muted-foreground mt-1">
                开始时间: {formatTimestamp(node.startTime)}
                {node.endTime && ` - 结束时间: ${formatTimestamp(node.endTime)}`}
              </div>
            )}
            
            {/* 显示输入数据 */}
            {node.input && (
              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs">
                <div className="font-medium text-blue-800 mb-1">输入数据:</div>
                <pre className="text-blue-700 whitespace-pre-wrap">
                  {typeof node.input === 'string' ? node.input : JSON.stringify(node.input, null, 2)}
                </pre>
              </div>
            )}
            
            {/* 显示输出数据 */}
            {node.output && (
              <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded text-xs">
                <div className="font-medium text-green-800 mb-1">输出数据:</div>
                <pre className="text-green-700 whitespace-pre-wrap">
                  {typeof node.output === 'string' ? node.output : JSON.stringify(node.output, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
        
        {/* 子节点 */}
        {isExpanded && hasChildren && (
          <div className="mt-1">
            {node.children?.map(child => renderTimelineNode(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  // 渲染时间线事件
  const renderTimelineEvent = (event: TimelineEvent, index: number) => {
    const isSelected = selectedEvent?.timestamp === event.timestamp
    
    return (
      <div 
        key={`${event.timestamp}-${index}`}
        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
          isSelected ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
        }`}
        onClick={() => setSelectedEvent(isSelected ? null : event)}
      >
        <div className="flex-shrink-0 mt-0.5">
          {getEventIcon(event.type, event.data.status)}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <div className="font-medium text-sm">{event.data.name}</div>
            <div className="flex items-center gap-2">
              {event.cost_time > 0 && (
                <span className="text-xs text-muted-foreground">
                  {formatDuration(event.cost_time)}
                </span>
              )}
              <Badge variant="outline" className="text-xs">
                {event.type.replace(/_/g, ' ')}
              </Badge>
            </div>
          </div>
          
          <div className="text-xs text-muted-foreground mt-1">
            {formatTimestamp(event.timestamp)}
          </div>
          
          {/* 显示输入数据 */}
          {event.data.input && (
            <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs">
              <div className="font-medium text-blue-800 mb-1">输入:</div>
              <pre className="text-blue-700 whitespace-pre-wrap">
                {typeof event.data.input === 'string' ? event.data.input : JSON.stringify(event.data.input, null, 2)}
              </pre>
            </div>
          )}
          
          {/* 显示输出数据 */}
          {event.data.output && (
            <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded text-xs">
              <div className="font-medium text-green-800 mb-1">输出:</div>
              <pre className="text-green-700 whitespace-pre-wrap">
                {typeof event.data.output === 'string' ? event.data.output : JSON.stringify(event.data.output, null, 2)}
              </pre>
            </div>
          )}
          
          {/* 显示使用情况 */}
          {event.data.usage && (
            <div className="mt-2 p-2 bg-gray-50 border border-gray-200 rounded text-xs">
              <div className="font-medium text-gray-800 mb-1">使用情况:</div>
              <div className="text-gray-700">
                {event.data.usage.completion_tokens !== undefined && (
                  <div>完成令牌: {event.data.usage.completion_tokens}</div>
                )}
                {event.data.usage.prompt_tokens !== undefined && (
                  <div>提示令牌: {event.data.usage.prompt_tokens}</div>
                )}
                {event.data.usage.type && (
                  <div>类型: {event.data.usage.type}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // 初始展开所有节点
  useEffect(() => {
    if (nodes.length > 0) {
      const allNodeIds = new Set(nodes.map(node => node.id))
      setExpandedNodes(allNodeIds)
    }
  }, [nodes])

  if (!isActive && events.length === 0 && nodes.length === 0) return null

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader 
        className="cursor-pointer flex flex-row items-center justify-between space-y-0 pb-2"
        onClick={() => setExpanded(!expanded)}
      >
        <CardTitle className="text-lg flex items-center gap-2">
          {isActive ? (
            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
          ) : (
            <Clock className="h-5 w-5 text-gray-500" />
          )}
          执行时间线
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation()
              setShowRaw(!showRaw)
            }}
          >
            {showRaw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showRaw ? "隐藏" : "显示"}原始数据
          </Button>
          <div className="text-sm text-muted-foreground">
            {expanded ? "收起" : "展开"}
          </div>
        </div>
      </CardHeader>
      
      {expanded && (
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Button
              variant={nodes.length > 0 ? "default" : "outline"}
              size="sm"
              onClick={() => {}}
            >
              节点视图 ({nodes.length})
            </Button>
            <Button
              variant={events.length > 0 ? "default" : "outline"}
              size="sm"
              onClick={() => {}}
            >
              事件视图 ({events.length})
            </Button>
          </div>
          
          <ScrollArea className="w-full rounded-md border" style={{ maxHeight }}>
            <div className="p-4 space-y-3">
              {nodes.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">流程节点</h3>
                  {nodes.map(node => renderTimelineNode(node))}
                  {nodes.length > 0 && events.length > 0 && <Separator className="my-4" />}
                </div>
              ) : null}
              
              {events.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">事件日志</h3>
                  {events.map((event, index) => renderTimelineEvent(event, index))}
                </div>
              ) : null}
              
              {events.length === 0 && nodes.length === 0 && (
                <div className="text-center text-muted-foreground py-4">
                  等待开始处理...
                </div>
              )}
            </div>
          </ScrollArea>
          
          {/* 显示原始数据 */}
          {showRaw && selectedEvent && selectedEvent.raw && (
            <div className="mt-4">
              <div className="flex items-center gap-2 mb-2">
                <Code className="h-4 w-4" />
                <h3 className="text-sm font-medium">原始数据</h3>
              </div>
              <div className="p-3 bg-gray-100 border rounded-md">
                <pre className="text-xs whitespace-pre-wrap">
                  {selectedEvent.raw}
                </pre>
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}