// API服务模块，用于处理与后端的通信

export interface StockAnalysisRequest {
  stock: string;
  market: string;
}

export interface StockAnalysisResponse {
  stock: string;
  market: string;
  summary: string;
  sentiment: "positive" | "negative" | "neutral";
  treeData: any;
  opportunities: Array<{
    title: string;
    description: string;
  }>;
  risks: Array<{
    title: string;
    description: string;
  }>;
  metadata: {
    stock: string;
    market: string;
    timestamp: string;
    source: string;
  };
}

// 导入进度日志管理器
import { progressLogManager } from "@/lib/progress-log-manager-class";

export class StockAnalysisService {
  private static baseUrl = process.env.NODE_ENV === 'production' 
    ? '' 
    : '';
  private static abortController: AbortController | null = null;

  /**
   * 调用股票分析API
   * @param request 包含股票代码和市场的请求对象
   * @returns 分析结果
   */
  static async analyzeStock(request: StockAnalysisRequest, maxRetries: number = 2): Promise<StockAnalysisResponse> {
    // 取消之前的请求
    if (this.abortController) {
      this.abortController.abort();
    }
    
    // 创建新的AbortController
    this.abortController = new AbortController();
    
    // 添加开始请求日志
    const startLog = progressLogManager.addLog("API请求", `准备发送请求到 ${this.baseUrl}/api/stock-analysis`, "processing");
    
    let lastError: Error | null = null;
    
    try {
      for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
        try {
          const startTime = Date.now();
          
          // 添加请求详情日志
          if (attempt > 1) {
            progressLogManager.updateLog(startLog.id, "processing", `重试请求 (${attempt}/${maxRetries + 1}): 股票=${request.stock}, 市场=${request.market}`);
          } else {
            progressLogManager.updateLog(startLog.id, "processing", `发送请求: 股票=${request.stock}, 市场=${request.market}`);
          }
          
          // 创建一个超时控制器
          const timeoutController = new AbortController();
          const timeoutId = setTimeout(() => {
            timeoutController.abort();
          }, 65000); // 65秒超时，略大于后端的60秒
          
          // 使用Promise.race来处理超时
          const fetchPromise = fetch(`${this.baseUrl}/api/stock-analysis`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(request),
            signal: this.abortController.signal,
          });
          
          const response = await Promise.race([
            fetchPromise,
            new Promise((_, reject) => {
              timeoutController.signal.addEventListener('abort', () => {
                reject(new Error('请求超时'));
              });
            })
          ]);
          
          // 清除超时定时器
          clearTimeout(timeoutId);

          // 更新请求状态
          progressLogManager.updateLog(startLog.id, "processing", `已发送请求，等待响应 (${Date.now() - startTime}ms)`);

          if (!response.ok) {
            // 请求失败
            progressLogManager.updateLog(startLog.id, "error", `请求失败: ${response.status} ${response.statusText}`);
            const errorData = await response.json();
            throw new Error(errorData.error || '请求失败');
          }

          // 请求成功
          progressLogManager.updateLog(startLog.id, "completed", `请求成功，正在处理响应数据 (${Date.now() - startTime}ms)`);
          
          // 添加数据处理日志
          const processLog = progressLogManager.addLog("数据处理", "解析API响应数据", "processing");
          
          const data = await response.json();
          
          // 更新数据处理状态
          progressLogManager.updateLog(processLog.id, "completed", "响应数据解析完成");
          
          // 添加完成日志
          progressLogManager.addLog("完成", "股票分析流程已完成", "completed");
          
          return data;
        } catch (error) {
          lastError = error instanceof Error ? error : new Error('未知错误');
          
          // 如果是取消请求或超时，直接抛出错误
          if (lastError.name === 'AbortError' || lastError.message === '请求已取消') {
            progressLogManager.updateLog(startLog.id, "error", "请求已取消");
            throw new Error("请求已取消");
          }
          
          if (lastError.message === '请求超时') {
            progressLogManager.updateLog(startLog.id, "error", "请求超时，服务器响应时间过长");
            throw new Error("请求超时，服务器响应时间过长");
          }
          
          // 如果是最后一次尝试，直接抛出错误
          if (attempt === maxRetries + 1) {
            progressLogManager.updateLog(startLog.id, "error", `请求异常: ${lastError.message}`);
            throw lastError;
          }
          
          // 否则记录错误并重试
          progressLogManager.updateLog(startLog.id, "error", `请求失败，准备重试: ${lastError.message}`);
          
          // 等待一段时间再重试
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
      }
      
      // 理论上不会执行到这里，但为了类型安全
      throw lastError || new Error('未知错误');
    } finally {
      // 清理AbortController
      this.abortController = null;
    }
  }
  
  // 取消请求的方法
  static cancelRequest(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
      progressLogManager.addLog("取消请求", "用户取消了股票分析请求", "error");
    }
  }

  /**
   * 调用外部工作流API（如Coze平台）
   * 注意：这个方法应该在服务端调用，不要在前端直接使用
   * @param stock 股票代码
   * @param market 市场
   * @returns 工作流执行结果
   */
  static async callExternalWorkflow(stock: string, market: string): Promise<any> {
    // 这里应该包含实际调用外部API的逻辑
    // 例如调用Coze平台的工作流API
    
    // 示例代码（需要在服务端环境中使用）：
    /*
    const response = await fetch('https://api.coze.com/v1/workflow/run', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.COZE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        workflow_id: process.env.COZE_WORKFLOW_ID,
        parameters: { stock, market }
      })
    });
    
    if (!response.ok) {
      throw new Error('外部API调用失败');
    }
    
    return await response.json();
    */
    
    // 目前返回模拟数据
    return {
      success: true,
      data: {
        // 模拟返回的数据结构
      }
    };
  }
}