"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { CheckCircle, Clock, Loader2, AlertCircle } from "lucide-react"
import { LogEntry } from "@/lib/progress-log-manager-class"

interface ProgressLoggerProps {
  logs: LogEntry[]
  isActive: boolean
}

export default function ProgressLogger({ logs, isActive }: ProgressLoggerProps) {
  const [expanded, setExpanded] = useState(true)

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

  const formatDuration = (duration?: number) => {
    if (!duration) return ""
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(2)}s`
  }

  if (!isActive && logs.length === 0) return null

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
          <ScrollArea className="h-[300px] w-full rounded-md border p-4">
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
                    <div className="mt-0.5">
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
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground">{log.message}</div>
                      <div className="text-xs text-muted-foreground">{log.timestamp}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </CardContent>
      )}
    </Card>
  )
}

// 创建一个日志管理器，用于在应用中跟踪进度
import { ProgressLogManager } from "@/lib/progress-log-manager-class"

// 创建全局日志管理器实例
export const progressLogManager = new ProgressLogManager()