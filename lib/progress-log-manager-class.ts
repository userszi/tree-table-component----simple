// 日志条目接口定义
export interface LogEntry {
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

// 日志管理器类，用于在服务端管理进度日志
export class ProgressLogManager {
  private logs: LogEntry[] = []
  private listeners: ((logs: LogEntry[]) => void)[] = []
  private startTimes: Record<string, number> = {}

  // 添加日志监听器
  addListener(listener: (logs: LogEntry[]) => void) {
    this.listeners.push(listener)
    listener(this.logs)
  }

  // 移除日志监听器
  removeListener(listener: (logs: LogEntry[]) => void) {
    const index = this.listeners.indexOf(listener)
    if (index > -1) {
      this.listeners.splice(index, 1)
    }
  }

  // 通知所有监听器
  private notifyListeners() {
    this.listeners.forEach(listener => listener([...this.logs]))
  }

  // 添加新日志
  addLog(
    stage: string, 
    message: string, 
    status: LogEntry["status"] = "pending",
    options?: {
      eventType?: LogEntry["eventType"]
      inputData?: any
      outputData?: any
      parentLogId?: string
      metadata?: Record<string, any>
    }
  ): LogEntry {
    const id = `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const timestamp = new Date().toLocaleTimeString()
    
    const log: LogEntry = {
      id,
      timestamp,
      stage,
      message,
      status,
      eventType: options?.eventType,
      inputData: options?.inputData,
      outputData: options?.outputData,
      parentLogId: options?.parentLogId,
      metadata: options?.metadata
    }

    this.logs.push(log)
    
    // 如果是开始处理，记录开始时间
    if (status === "processing") {
      this.startTimes[id] = Date.now()
    }
    
    // 如果有父日志ID，将当前日志ID添加到父日志的childrenLogIds中
    if (options?.parentLogId) {
      const parentLog = this.logs.find(l => l.id === options.parentLogId)
      if (parentLog) {
        if (!parentLog.childrenLogIds) {
          parentLog.childrenLogIds = []
        }
        parentLog.childrenLogIds.push(id)
      }
    }
    
    this.notifyListeners()
    return log
  }

  // 更新日志状态
  updateLog(
    id: string, 
    status: LogEntry["status"], 
    message?: string,
    options?: {
      outputData?: any
      metadata?: Record<string, any>
    }
  ) {
    const log = this.logs.find(l => l.id === id)
    if (log) {
      log.status = status
      if (message) {
        log.message = message
      }
      
      // 更新输出数据和元数据
      if (options?.outputData) {
        log.outputData = options.outputData
      }
      
      if (options?.metadata) {
        log.metadata = { ...log.metadata, ...options.metadata }
      }
      
      // 如果是完成状态，计算持续时间
      if (status === "completed" && this.startTimes[id]) {
        log.duration = Date.now() - this.startTimes[id]
      }
      
      this.notifyListeners()
    }
  }

  // 清空日志
  clearLogs() {
    this.logs = []
    this.startTimes = {}
    this.notifyListeners()
  }

  // 获取所有日志
  getLogs(): LogEntry[] {
    return [...this.logs]
  }

  // 获取根日志（没有父日志的日志）
  getRootLogs(): LogEntry[] {
    return this.logs.filter(log => !log.parentLogId)
  }

  // 获取指定日志的子日志
  getChildLogs(parentLogId: string): LogEntry[] {
    return this.logs.filter(log => log.parentLogId === parentLogId)
  }

  // 获取日志树结构
  getLogTree(): LogEntry[] {
    const rootLogs = this.getRootLogs()
    
    // 递归构建日志树
    const buildTree = (logs: LogEntry[]): LogEntry[] => {
      return logs.map(log => {
        const children = this.getChildLogs(log.id)
        if (children.length > 0) {
          return {
            ...log,
            childrenLogIds: children.map(child => child.id),
            children: buildTree(children)
          }
        }
        return log
      })
    }
    
    return buildTree(rootLogs)
  }

  // 根据事件类型获取日志
  getLogsByEventType(eventType: LogEntry["eventType"]): LogEntry[] {
    return this.logs.filter(log => log.eventType === eventType)
  }

  // 根据阶段获取日志
  getLogsByStage(stage: string): LogEntry[] {
    return this.logs.filter(log => log.stage === stage)
  }

  // 获取特定时间范围内的日志
  getLogsByTimeRange(startTime: Date, endTime: Date): LogEntry[] {
    const start = startTime.getTime()
    const end = endTime.getTime()
    
    return this.logs.filter(log => {
      const logTime = new Date(log.timestamp).getTime()
      return logTime >= start && logTime <= end
    })
  }

  // 便捷方法：创建流程开始日志
  startProcess(stage: string, message: string, inputData?: any): LogEntry {
    return this.addLog(stage, message, "processing", {
      eventType: "process_start",
      inputData
    })
  }

  // 便捷方法：创建流程结束日志
  endProcess(logId: string, message: string, outputData?: any): void {
    this.updateLog(logId, "completed", message, {
      outputData,
      metadata: { eventType: "process_end" }
    })
  }

  // 便捷方法：创建API请求开始日志
  startApiRequest(stage: string, message: string, inputData?: any, parentLogId?: string): LogEntry {
    return this.addLog(stage, message, "processing", {
      eventType: "api_request_start",
      inputData,
      parentLogId
    })
  }

  // 便捷方法：创建API请求结束日志
  endApiRequest(logId: string, message: string, outputData?: any): void {
    this.updateLog(logId, "completed", message, {
      outputData,
      metadata: { eventType: "api_request_end" }
    })
  }

  // 便捷方法：创建数据处理日志
  logDataProcessing(stage: string, message: string, inputData?: any, outputData?: any, parentLogId?: string): LogEntry {
    return this.addLog(stage, message, "completed", {
      eventType: "data_processing",
      inputData,
      outputData,
      parentLogId
    })
  }

  // 便捷方法：创建错误日志
  logError(stage: string, message: string, error?: any, parentLogId?: string): LogEntry {
    return this.addLog(stage, message, "error", {
      eventType: "error",
      inputData: error,
      parentLogId
    })
  }

  // 便捷方法：创建信息日志
  logInfo(stage: string, message: string, data?: any, parentLogId?: string): LogEntry {
    return this.addLog(stage, message, "completed", {
      eventType: "info",
      inputData: data,
      parentLogId
    })
  }
}

// 创建全局日志管理器实例
export const progressLogManager = new ProgressLogManager()