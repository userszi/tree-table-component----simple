// 外部API服务 - 仅在服务端使用
const API_URL = 'https://b2b-aicubes.myhexin.com/agent-studio/flow/run_by_flux';
const API_TOKEN = 'eyJhbGciOiJIUzUxMiJ9.eyJ1c2VyIjoie1wiaWRcIjoxNDUyLFwidXNlcm5hbWVcIjpcInpoYW5ncWlydWlcIn0iLCJqdGkiOiIxIn0.HDbL4YUZeaTfWHPpDeZ4vEEvhi-AAi4wi862vB5DhWgdPw1vZGv0zE8IOv3V3gp-sV4A2TSetXScOqv-F1pt8A';

// 导入进度日志管理器
import { progressLogManager } from "@/lib/progress-log-manager-class";

export interface ExternalApiRequest {
  sessionId: string;
  traceId: string;
  inputVariableValue: {
    stock: string;
    market: string;
  };
  mode: string;
  flowId: string;
  releaseState: number;
  debugStream: boolean;
}

export interface ExternalApiResponse {
  data: {
    status_msg: string;
    status_code: number;
    response: {
      text: string;
    };
    usage: {
      completion_tokens: number;
      prompt_tokens: number;
      type: string;
    };
    cost_time: number;
  };
  type: string;
  cost_time: number;
}

/**
 * 调用外部API获取股票分析数据
 * 注意：此函数只能在服务端环境中使用，不能在前端直接调用
 * @param stock 股票代码
 * @param market 市场代码
 * @returns API响应数据
 */
export async function fetchStockAnalysis(stock: string, market: string): Promise<ExternalApiResponse> {
  // 检查是否在服务端环境
  if (typeof window !== 'undefined') {
    throw new Error('fetchStockAnalysis 只能在服务端环境中调用，请通过 /api/stock-analysis 接口调用');
  }
  // 添加开始日志
  const initLog = progressLogManager.addLog("外部API", "初始化外部API调用", "processing");
  
  // 生成随机的sessionId和traceId
  const sessionId = generateUUID();
  const traceId = `${Math.floor(Math.random() * 100000)}_${Date.now()}`;
  
  progressLogManager.updateLog(initLog.id, "processing", `已生成会话ID: ${sessionId.substring(0, 8)}...`);

  const requestData: ExternalApiRequest = {
    sessionId,
    traceId,
    inputVariableValue: {
      stock,
      market
    },
    mode: 'WORK_FLOW',
    flowId: '21222',
    releaseState: 0,
    debugStream: true
  };

  // 添加请求准备日志
  const requestLog = progressLogManager.addLog("外部API", "准备发送请求到外部服务", "processing");

  try {
    const startTime = Date.now();
    
    
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_TOKEN}`
      },
      body: JSON.stringify(requestData),
      // 增加超时时间到10分钟
      signal: AbortSignal.timeout(600000)
    });

    progressLogManager.updateLog(requestLog.id, "processing", `请求已发送，等待响应 (${Date.now() - startTime}ms)`);

    if (!response.ok) {
      progressLogManager.updateLog(requestLog.id, "error", `API请求失败: ${response.status} ${response.statusText}`);
      throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
    }

    // 添加响应处理日志
    const responseLog = progressLogManager.addLog("外部API", "正在处理流式响应", "processing");
    
    
    let responseText = '';
    let chunkCount = 0;
    let foundFinalResult = false;
    let finalResult = null;
    let lastResultJson = null; // 存储最后一个type=result的JSON
    
    // 检查是否有响应体
    if (!response.body) {
      progressLogManager.updateLog(responseLog.id, "error", "响应体为空");
      throw new Error('响应体为空');
    }
    
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    
    progressLogManager.updateLog(responseLog.id, "processing", "开始读取流式数据");
    
    try {
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          progressLogManager.updateLog(responseLog.id, "processing", `流式数据读取完成，共接收${chunkCount}个数据块`);
          break;
        }
        
        chunkCount++;
        const chunk = decoder.decode(value, { stream: true });
        responseText += chunk;
        
        // 实时处理每个数据块
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data:') && line.trim().length > 5) {
            try {
              const jsonStr = line.replace(/^data:\s*/, '');
              const parsed = JSON.parse(jsonStr);
              
              // 只保存type=result的JSON作为最后一个
              if (parsed.type === 'result') {
                lastResultJson = parsed;
              }
              
              // 检查是否是最终结果
              if (parsed.data && parsed.data.response && parsed.data.response.text) {
                finalResult = parsed;
                foundFinalResult = true;
                progressLogManager.updateLog(responseLog.id, "processing", `找到最终结果数据，文本长度: ${parsed.data.response.text.length}`);
              }
              
            } catch (e) {
              // 静默处理解析错误
            }
          }
        }
        
        // 如果已经找到最终结果，可以选择继续等待或提前结束
        if (foundFinalResult && chunkCount > 10) {
          break;
        }
      }
    } finally {
      reader.releaseLock();
    }
    
    // 打印最后一个type=result的JSON
    if (lastResultJson) {
      console.log('=== 最后一个type=result的JSON ===');
      console.log(JSON.stringify(lastResultJson, null, 2));
      console.log('========================');
    } else {
      console.log('未找到type=result的JSON数据');
    }
    
    progressLogManager.updateLog(responseLog.id, "processing", `已接收响应数据，大小: ${responseText.length} 字符，数据块数: ${chunkCount}`);
    
    // 使用流式处理的结果
    let jsonText = '';
    
    // 优先使用流式处理中保存的最后一个type=result的JSON
    if (lastResultJson) {
      jsonText = JSON.stringify(lastResultJson);
      progressLogManager.updateLog(responseLog.id, "processing", "使用流式处理中保存的最后一个type=result的JSON");
    } else if (foundFinalResult && finalResult) {
      // 回退到流式处理中找到的最终结果
      jsonText = JSON.stringify(finalResult);
      progressLogManager.updateLog(responseLog.id, "processing", "使用流式处理中找到的最终结果");
    } else {
      // 回退到传统的文本解析方式
      
      const streamLog = progressLogManager.addLog("流式数据处理", "回退解析流式响应数据", "processing");
      
      // 提取JSON部分，去除"data:"前缀
      const lines = responseText.split('\n');
      
      progressLogManager.updateLog(streamLog.id, "processing", `已分割数据行: ${lines.length} 行`);
      
      // 修改过滤条件，匹配以"data:"开头的行（不要求空格）
      const jsonLines = lines.filter(line => 
        line.startsWith('data:') && 
        !line.includes('[DONE]') &&
        line.trim().length > 5 // 确保行有足够的内容
      );
      
      progressLogManager.updateLog(streamLog.id, "processing", `过滤后有效数据行: ${jsonLines.length} 行`);
      
      if (jsonLines.length > 0) {
        // 尝试从每个数据行中提取JSON
        let lastValidJsonFromText = '';
        let foundResponseData = false;
        
        for (let i = 0; i < jsonLines.length; i++) {
          const line = jsonLines[i];
          
          try {
            // 去除"data:"前缀，可能有空格也可能没有
            const jsonStr = line.replace(/^data:\s*/, '');
            
            // 尝试解析JSON，如果成功则保存这个数据
            const parsedData = JSON.parse(jsonStr);
            
            // 检查是否是我们需要的结果数据（包含response字段）
            if (parsedData.data && parsedData.data.response) {
              lastValidJsonFromText = jsonStr;
              foundResponseData = true;
              progressLogManager.updateLog(streamLog.id, "processing", `已找到包含response的数据 (第${i+1}行)`);
              break; // 找到就停止
            }
          } catch (e) {
            // 如果解析失败，继续尝试下一个
          }
        }
        
        if (lastValidJsonFromText) {
          jsonText = lastValidJsonFromText;
          progressLogManager.updateLog(streamLog.id, "completed", `成功提取JSON数据，包含response字段: ${foundResponseData}`);
        } else {
          // 如果没有找到包含response的数据，使用最后一个可解析的数据
          progressLogManager.updateLog(streamLog.id, "processing", "未找到包含response的数据，尝试使用最后一个可解析的数据");
          
          for (let i = jsonLines.length - 1; i >= 0; i--) {
            try {
              const jsonStr = jsonLines[i].replace(/^data:\s*/, '');
              JSON.parse(jsonStr); // 验证是否可以解析
              jsonText = jsonStr;
              progressLogManager.updateLog(streamLog.id, "completed", `使用第${i+1}行数据作为最终结果`);
              break;
            } catch (e) {
              // 静默处理解析错误
            }
          }
        }
      }
    }
    
    if (!jsonText) {
      progressLogManager.updateLog(responseLog.id, "error", "无法从响应中提取有效的JSON数据");
      throw new Error('无法从响应中提取有效的JSON数据');
    }
    
    // 添加JSON解析日志
    const parseLog = progressLogManager.addLog("数据解析", "解析JSON响应数据", "processing");
    
    try {
      const data: ExternalApiResponse = JSON.parse(jsonText);
      
      progressLogManager.updateLog(parseLog.id, "completed", `JSON解析成功，耗时: ${Date.now() - startTime}ms`);
      progressLogManager.updateLog(initLog.id, "completed", `外部API调用完成，总耗时: ${Date.now() - startTime}ms`);
      
      return data;
    } catch (parseError) {
      progressLogManager.updateLog(parseLog.id, "error", `JSON解析失败: ${parseError instanceof Error ? parseError.message : '未知错误'}`);
      throw new Error(`JSON解析失败: ${parseError instanceof Error ? parseError.message : '未知错误'}`);
    }
  } catch (error) {
    // 检查是否是超时错误
    if (error instanceof Error && error.name === 'TimeoutError') {
      progressLogManager.updateLog(initLog.id, "error", `外部API调用超时: 请求超过60秒未响应`);
      throw new Error('API请求超时，请稍后重试');
    }
    
    // 检查是否是网络错误
    if (error instanceof Error && error.message.includes('fetch')) {
      progressLogManager.updateLog(initLog.id, "error", `网络连接错误: ${error.message}`);
      throw new Error('网络连接失败，请检查网络连接后重试');
    }
    
    progressLogManager.updateLog(initLog.id, "error", `外部API调用异常: ${error instanceof Error ? error.message : '未知错误'}`);
    throw error;
  }
}

/**
 * 生成UUID
 * @returns UUID字符串
 */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}