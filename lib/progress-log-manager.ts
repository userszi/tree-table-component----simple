// 导出日志管理器实例，使其可以在服务端使用
import { ProgressLogManager } from "../components/progress-logger";

// 创建全局日志管理器实例
export const progressLogManager = new ProgressLogManager();