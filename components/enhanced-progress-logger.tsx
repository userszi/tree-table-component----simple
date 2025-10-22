"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CheckCircle, Clock, Loader2, AlertCircle, ChevronDown, ChevronRight, Eye, Code, Database, Send, Download, Zap, Info, Play } from "lucide-react"
import { progressLogManager } from "@/lib/progress-log-manager-class"

// 日志条目接口定义
interface LogEntry {
  id: string
  timestamp: string
  stage: string
  message: string
  status: "pending" | "processing" | "completed" | "error"
  duration?: number
  // 新增字段，支持更详细的流程跟踪
  eventType?: "process_start" | "process_end" | "api_request_start" | "api_request_end" | "data_processing" | "error" | "info"
  inputData?: any
  outputData?: any
  parentLogId?: string
  childrenLogIds?: string[]
  metadata?: Record<string, any>
}

interface EnhancedProgressLoggerProps {
  logs: LogEntry[]
  isActive: boolean
}

export default function EnhancedProgressLogger({ logs, isActive }: EnhancedProgressLoggerProps) {
  const [expanded, setExpanded] = useState(true)
  const [viewMode, setViewMode] = useState<"timeline" | "list">("timeline")
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [showRawData, setShowRawData] = useState<Record<string, boolean>>({})

  // 获取事件类型图标
  const getEventTypeIcon = (eventType?: LogEntry["eventType"]) => {
    switch (eventType) {
      case "process_start":
        return <Play className="h-4 w-4 text-blue-500" />
      case "process_end":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "api_request_start":
        return <Send className="h-4 w-4 text-purple-500" />
      case "api_request_end":
        return <Download className="h-4 w-4 text-purple-500" />
      case "data_processing":
        return <Database className="h-4 w-4 text-orange-500" />
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />
      case "info":
        return <Info className="h-4 w-4 text-gray-500" />
      default:
        return <Zap className="h-4 w-4 text-gray-400" />
    }
  }

  // 获取状态图标
  const getStatusIcon = (status: LogEntry["status"]) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "processing":
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />
      case "pending":
      default:
        return <Clock className="h-4 w-4 text-gray-400" />
    }
  }

  // 获取状态徽章
  const getStatusBadge = (status: LogEntry["status"]) => {
    switch (status) {
      case "completed":
        return <Badge variant="default" className="bg-green-100 text-green-800">完成</Badge>
      case "processing":
        return <Badge variant="default" className="bg-blue-100 text-blue-800">处理中</Badge>
      case "error":
        return <Badge variant="destructive">错误</Badge>
      case "pending":
      default:
        return <Badge variant="secondary">等待中</Badge>
    }
  }

  // 获取事件类型徽章
  const getEventTypeBadge = (eventType?: LogEntry["eventType"]) => {
    switch (eventType) {
      case "process_start":
        return <Badge variant="outline" className="text-blue-600 border-blue-200">流程开始</Badge>
      case "process_end":
        return <Badge variant="outline" className="text-green-600 border-green-200">流程结束</Badge>
      case "api_request_start":
        return <Badge variant="outline" className="text-purple-600 border-purple-200">API请求</Badge>
      case "api_request_end":
        return <Badge variant="outline" className="text-purple-600 border-purple-200">API响应</Badge>
      case "data_processing":
        return <Badge variant="outline" className="text-orange-600 border-orange-200">数据处理</Badge>
      case "error":
        return <Badge variant="destructive">错误</Badge>
      case "info":
        return <Badge variant="outline" className="text-gray-600 border-gray-200">信息</Badge>
      default:
        return null
    }
  }

  // 格式化持续时间
  const formatDuration = (duration?: number) => {
    if (!duration) return ""
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(2)}s`
  }

  // 切换节点展开状态
  const toggleNodeExpansion = (nodeId: string) => {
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

  // 切换原始数据显示
  const toggleRawData = (logId: string) => {
    setShowRawData(prev => ({
      ...prev,
      [logId]: !prev[logId]
    }))
  }

  // 构建日志树结构
  const buildLogTree = (logs: LogEntry[]) => {
    const logMap = new Map<string, LogEntry & { children: LogEntry[] }>()
    const rootLogs: (LogEntry & { children: LogEntry[] })[] = []

    // 创建所有日志的映射
    logs.forEach(log => {
      logMap.set(log.id, { ...log, children: [] })
    })

    // 构建树结构
    logs.forEach(log => {
      const logWithChildren = logMap.get(log.id)!
      if (log.parentLogId) {
        const parent = logMap.get(log.parentLogId)
        if (parent) {
          parent.children.push(logWithChildren)
        }
      } else {
        rootLogs.push(logWithChildren)
      }
    })

    return rootLogs
  }

  // 渲染时间线节点
  const renderTimelineNode = (log: LogEntry & { children: LogEntry[] }, level = 0) => {
    const isExpanded = expandedNodes.has(log.id)
    const hasChildren = log.children.length > 0
    const showRaw = showRawData[log.id]

    return (
      <div key={log.id} className="mb-4">
        <div 
          className={`flex items-start gap-3 p-3 rounded-lg border ${
            log.status === "error" ? "bg-red-50 border-red-200" : 
            log.status === "processing" ? "bg-blue-50 border-blue-200" : 
            log.status === "completed" ? "bg-green-50 border-green-200" : 
            "bg-gray-50 border-gray-200"
          }`}
          style={{ marginLeft: `${level * 20}px` }}
        >
          <div className="mt-0.5 flex items-center gap-1">
            {hasChildren && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => toggleNodeExpansion(log.id)}
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            )}
            {!hasChildren && <div className="w-6" />}
            {getEventTypeIcon(log.eventType)}
          </div>
          
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-medium text-sm">{log.stage}</div>
              <div className="flex items-center gap-2">
                {log.duration && (
                  <span className="text-xs text-muted-foreground">
                    {formatDuration(log.duration)}
                  </span>
                )}
                {getStatusBadge(log.status)}
              </div>
            </div>
            
            <div className="text-sm text-muted-foreground">{log.message}</div>
            
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{log.timestamp}</span>
              {getEventTypeBadge(log.eventType)}
            </div>
            
            {/* 显示输入/输出数据按钮 */}
            {(log.inputData || log.outputData) && (
              <div className="flex gap-2 mt-2">
                {log.inputData && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => toggleRawData(log.id)}
                  >
                    <Eye className="h-3 w-3 mr-1" />
                    输入数据
                  </Button>
                )}
                {log.outputData && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => toggleRawData(log.id)}
                  >
                    <Eye className="h-3 w-3 mr-1" />
                    输出数据
                  </Button>
                )}
              </div>
            )}
            
            {/* 显示原始数据 */}
            {showRaw && (log.inputData || log.outputData) && (
              <div className="mt-2 p-2 bg-gray-100 rounded text-xs">
                {log.inputData && (
                  <div className="mb-2">
                    <div className="font-medium mb-1 flex items-center gap-1">
                      <Send className="h-3 w-3" />
                      输入数据:
                    </div>
                    <pre className="whitespace-pre-wrap bg-white p-2 rounded border overflow-auto max-h-32">
                      {typeof log.inputData === 'string' 
                        ? log.inputData 
                        : JSON.stringify(log.inputData, null, 2)
                      }
                    </pre>
                  </div>
                )}
                {log.outputData && (
                  <div>
                    <div className="font-medium mb-1 flex items-center gap-1">
                      <Download className="h-3 w-3" />
                      输出数据:
                    </div>
                    <pre className="whitespace-pre-wrap bg-white p-2 rounded border overflow-auto max-h-32">
                      {typeof log.outputData === 'string' 
                        ? log.outputData 
                        : JSON.stringify(log.outputData, null, 2)
                      }
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        
        {/* 渲染子节点 */}
        {hasChildren && isExpanded && (
          <div className="mt-2">
            {log.children.map(child => renderTimelineNode(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  // 渲染列表视图
  const renderListView = () => {
    return (
      <div className="space-y-3">
        {logs.length === 0 ? (
          <div className="text-center text-muted-foreground py-4">
            等待开始处理...
          </div>
        ) : (
          logs.map((log) => (
            <div 
              key={log.id} 
              className={`flex items-start gap-3 p-3 rounded-lg border ${
                log.status === "error" ? "bg-red-50 border-red-200" : 
                log.status === "processing" ? "bg-blue-50 border-blue-200" : 
                log.status === "completed" ? "bg-green-50 border-green-200" : 
                "bg-gray-50 border-gray-200"
              }`}
            >
              <div className="mt-0.5 flex items-center gap-1">
                {getEventTypeIcon(log.eventType)}
                {getStatusIcon(log.status)}
              </div>
              
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="font-medium text-sm">{log.stage}</div>
                  <div className="flex items-center gap-2">
                    {log.duration && (
                      <span className="text-xs text-muted-foreground">
                        {formatDuration(log.duration)}
                      </span>
                    )}
                    {getStatusBadge(log.status)}
                    {getEventTypeBadge(log.eventType)}
                  </div>
                </div>
                
                <div className="text-sm text-muted-foreground">{log.message}</div>
                <div className="text-xs text-muted-foreground">{log.timestamp}</div>
                
                {/* 显示输入/输出数据按钮 */}
                {(log.inputData || log.outputData) && (
                  <div className="flex gap-2 mt-2">
                    {log.inputData && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => toggleRawData(log.id)}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        输入数据
                      </Button>
                    )}
                    {log.outputData && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => toggleRawData(log.id)}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        输出数据
                      </Button>
                    )}
                  </div>
                )}
                
                {/* 显示原始数据 */}
                {showRawData[log.id] && (log.inputData || log.outputData) && (
                  <div className="mt-2 p-2 bg-gray-100 rounded text-xs">
                    {log.inputData && (
                      <div className="mb-2">
                        <div className="font-medium mb-1 flex items-center gap-1">
                          <Send className="h-3 w-3" />
                          输入数据:
                        </div>
                        <pre className="whitespace-pre-wrap bg-white p-2 rounded border overflow-auto max-h-32">
                          {typeof log.inputData === 'string' 
                            ? log.inputData 
                            : JSON.stringify(log.inputData, null, 2)
                          }
                        </pre>
                      </div>
                    )}
                    {log.outputData && (
                      <div>
                        <div className="font-medium mb-1 flex items-center gap-1">
                          <Download className="h-3 w-3" />
                          输出数据:
                        </div>
                        <pre className="whitespace-pre-wrap bg-white p-2 rounded border overflow-auto max-h-32">
                          {typeof log.outputData === 'string' 
                            ? log.outputData 
                            : JSON.stringify(log.outputData, null, 2)
                          }
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    )
  }

  if (!isActive && logs.length === 0) return null

  const logTree = buildLogTree(logs)

  return (
    <Card className="w-full">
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
          处理进度
        </CardTitle>
        <div className="text-sm text-muted-foreground">
          {expanded ? "收起" : "展开"}
        </div>
      </CardHeader>
      
      {expanded && (
        <CardContent>
          <Tabs defaultValue="timeline" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="timeline" onClick={() => setViewMode("timeline")}>
                时间线视图
              </TabsTrigger>
              <TabsTrigger value="list" onClick={() => setViewMode("list")}>
                列表视图
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="timeline" className="mt-4">
              <ScrollArea className="h-[400px] w-full rounded-md border p-4">
                <div className="space-y-2">
                  {logs.length === 0 ? (
                    <div className="text-center text-muted-foreground py-4">
                      等待开始处理...
                    </div>
                  ) : (
                    logTree.map(log => renderTimelineNode(log))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
            
            <TabsContent value="list" className="mt-4">
              <ScrollArea className="h-[400px] w-full rounded-md border p-4">
                {renderListView()}
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </CardContent>
      )}
    </Card>
  )
}

// 导出组件和进度日志管理器
export { progressLogManager, type LogEntry }