// 时间线事件类型定义
export type TimelineEventType = 
  | "single_middle_process_start"  // 流程开始
  | "single_middle_process_end"    // 流程结束
  | "api_request_start"            // API请求开始
  | "api_request_end"              // API请求结束
  | "data_processing_start"        // 数据处理开始
  | "data_processing_end"          // 数据处理结束
  | "error"                        // 错误事件

// 时间线事件数据结构
export interface TimelineEventData {
  id: string
  name: string
  status?: string
  input?: any
  output?: any
  usage?: {
    completion_tokens?: number
    prompt_tokens?: number
    type?: string
  }
  cost?: number
  [key: string]: any
}

// 时间线事件
export interface TimelineEvent {
  type: TimelineEventType
  data: TimelineEventData
  cost_time: number
  timestamp: string
  raw?: string // 原始数据，用于调试
}

// 时间线组件属性
export interface TimelineProps {
  events: TimelineEvent[]
  isActive?: boolean
  showRawData?: boolean
  maxHeight?: string
}

// 时间线节点状态
export type TimelineNodeStatus = 
  | "pending"     // 等待中
  | "processing"  // 处理中
  | "completed"   // 已完成
  | "error"       // 错误
  | "warning"     // 警告

// 时间线节点
export interface TimelineNode {
  id: string
  name: string
  status: TimelineNodeStatus
  startTime?: string
  endTime?: string
  duration?: number
  input?: any
  output?: any
  metadata?: Record<string, any>
  children?: TimelineNode[]
  parent?: string
  level: number
}