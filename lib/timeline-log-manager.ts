import { TimelineEvent, TimelineEventType, TimelineNode, TimelineNodeStatus } from "@/types/timeline"

// 增强的日志条目接口
export interface EnhancedLogEntry {
  id: string
  timestamp: string
  stage: string
  message: string
  status: "pending" | "processing" | "completed" | "error"
  duration?: number
  // 新增字段，支持更详细的跟踪
  eventType?: TimelineEventType
  nodeId?: string
  parentNodeId?: string
  level?: number
  input?: any
  output?: any
  metadata?: Record<string, any>
  raw?: string // 原始数据
}

// 时间线日志管理器类，用于跟踪详细的流程
export class TimelineLogManager {
  private logs: EnhancedLogEntry[] = []
  private timelineEvents: TimelineEvent[] = []
  private timelineNodes: Map<string, TimelineNode> = new Map()
  private listeners: ((logs: EnhancedLogEntry[]) => void)[] = []
  private timelineListeners: ((events: TimelineEvent[]) => void)[] = []
  private startTimes: Record<string, number> = {}
  private nodeHierarchy: Map<string, string[]> = new Map() // 父节点ID -> 子节点ID列表

  // 添加日志监听器
  addListener(listener: (logs: EnhancedLogEntry[]) => void) {
    this.listeners.push(listener)
    listener(this.logs)
  }

  // 移除日志监听器
  removeListener(listener: (logs: EnhancedLogEntry[]) => void) {
    const index = this.listeners.indexOf(listener)
    if (index > -1) {
      this.listeners.splice(index, 1)
    }
  }

  // 添加时间线事件监听器
  addTimelineListener(listener: (events: TimelineEvent[]) => void) {
    this.timelineListeners.push(listener)
    listener(this.timelineEvents)
  }

  // 移除时间线事件监听器
  removeTimelineListener(listener: (events: TimelineEvent[]) => void) {
    const index = this.timelineListeners.indexOf(listener)
    if (index > -1) {
      this.timelineListeners.splice(index, 1)
    }
  }

  // 通知所有监听器
  private notifyListeners() {
    this.listeners.forEach(listener => listener([...this.logs]))
  }

  // 通知时间线监听器
  private notifyTimelineListeners() {
    this.timelineListeners.forEach(listener => listener([...this.timelineEvents]))
  }

  // 添加新日志
  addLog(
    stage: string, 
    message: string, 
    status: EnhancedLogEntry["status"] = "pending",
    options: {
      eventType?: TimelineEventType
      nodeId?: string
      parentNodeId?: string
      level?: number
      input?: any
      output?: any
      metadata?: Record<string, any>
      raw?: string
    } = {}
  ): EnhancedLogEntry {
    const id = options.nodeId || `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const timestamp = new Date().toLocaleTimeString()
    
    const log: EnhancedLogEntry = {
      id,
      timestamp,
      stage,
      message,
      status,
      eventType: options.eventType,
      nodeId: id,
      parentNodeId: options.parentNodeId,
      level: options.level || 0,
      input: options.input,
      output: options.output,
      metadata: options.metadata,
      raw: options.raw
    }

    this.logs.push(log)
    
    // 如果是开始处理，记录开始时间
    if (status === "processing") {
      this.startTimes[id] = Date.now()
    }
    
    // 更新节点层次结构
    if (options.parentNodeId) {
      if (!this.nodeHierarchy.has(options.parentNodeId)) {
        this.nodeHierarchy.set(options.parentNodeId, [])
      }
      this.nodeHierarchy.get(options.parentNodeId)?.push(id)
    }
    
    this.notifyListeners()
    return log
  }

  // 添加时间线事件
  addTimelineEvent(
    type: TimelineEventType,
    data: TimelineEvent["data"],
    costTime: number = 0,
    raw?: string
  ): TimelineEvent {
    const event: TimelineEvent = {
      type,
      data,
      cost_time: costTime,
      timestamp: new Date().toISOString(),
      raw
    }
    
    this.timelineEvents.push(event)
    this.notifyTimelineListeners()
    
    // 同时添加到日志中
    const isStartEvent = type.includes("_start")
    const status = isStartEvent ? "processing" : "completed"
    
    this.addLog(
      data.name,
      `${isStartEvent ? "开始" : "结束"}${data.name}`,
      status,
      {
        eventType: type,
        nodeId: data.id,
        input: data.input,
        output: data.output,
        metadata: data,
        raw
      }
    )
    
    return event
  }

  // 开始一个流程节点
  startNode(
    id: string,
    name: string,
    parentNodeId?: string,
    input?: any,
    metadata?: Record<string, any>
  ): TimelineNode {
    const node: TimelineNode = {
      id,
      name,
      status: "processing",
      startTime: new Date().toISOString(),
      input,
      metadata,
      parentNodeId,
      level: parentNodeId ? (this.timelineNodes.get(parentNodeId)?.level || 0) + 1 : 0
    }
    
    this.timelineNodes.set(id, node)
    
    // 添加开始事件
    this.addTimelineEvent("single_middle_process_start", {
      id,
      name,
      input,
      ...metadata
    })
    
    return node
  }

  // 结束一个流程节点
  endNode(
    id: string,
    output?: any,
    metadata?: Record<string, any>
  ): TimelineNode | null {
    const node = this.timelineNodes.get(id)
    if (!node) return null
    
    node.status = "completed"
    node.endTime = new Date().toISOString()
    node.output = output
    
    if (node.startTime) {
      node.duration = new Date(node.endTime).getTime() - new Date(node.startTime).getTime()
    }
    
    if (metadata) {
      node.metadata = { ...node.metadata, ...metadata }
    }
    
    // 添加结束事件
    this.addTimelineEvent("single_middle_process_end", {
      id,
      name: node.name,
      status: "TRUE",
      input: node.input,
      output,
      ...node.metadata
    }, node.duration || 0)
    
    return node
  }

  // 更新日志状态
  updateLog(id: string, status: EnhancedLogEntry["status"], message?: string, output?: any) {
    const log = this.logs.find(l => l.id === id)
    if (log) {
      log.status = status
      if (message) {
        log.message = message
      }
      if (output) {
        log.output = output
      }
      
      // 如果是完成状态，计算持续时间
      if (status === "completed" && this.startTimes[id]) {
        log.duration = Date.now() - this.startTimes[id]
      }
      
      this.notifyListeners()
    }
  }

  // 获取时间线节点
  getTimelineNode(id: string): TimelineNode | undefined {
    return this.timelineNodes.get(id)
  }

  // 获取所有时间线节点
  getTimelineNodes(): TimelineNode[] {
    return Array.from(this.timelineNodes.values())
  }

  // 获取根节点（没有父节点的节点）
  getRootNodes(): TimelineNode[] {
    return Array.from(this.timelineNodes.values()).filter(node => !node.parentNodeId)
  }

  // 获取节点的子节点
  getChildNodes(parentId: string): TimelineNode[] {
    const childIds = this.nodeHierarchy.get(parentId) || []
    return childIds.map(id => this.timelineNodes.get(id)).filter(Boolean) as TimelineNode[]
  }

  // 构建节点树
  buildNodeTree(): TimelineNode[] {
    const rootNodes = this.getRootNodes()
    
    const buildChildren = (node: TimelineNode): TimelineNode => {
      const children = this.getChildNodes(node.id)
      if (children.length > 0) {
        node.children = children.map(child => buildChildren(child))
      }
      return node
    }
    
    return rootNodes.map(node => buildChildren({ ...node }))
  }

  // 清空日志
  clearLogs() {
    this.logs = []
    this.timelineEvents = []
    this.timelineNodes.clear()
    this.startTimes = {}
    this.nodeHierarchy.clear()
    this.notifyListeners()
    this.notifyTimelineListeners()
  }

  // 获取所有日志
  getLogs(): EnhancedLogEntry[] {
    return [...this.logs]
  }

  // 获取所有时间线事件
  getTimelineEvents(): TimelineEvent[] {
    return [...this.timelineEvents]
  }
}

// 创建全局时间线日志管理器实例
export const timelineLogManager = new TimelineLogManager()