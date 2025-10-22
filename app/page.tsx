"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import DataDisplay from "@/components/data-display"
import EnhancedProgressLogger, { progressLogManager } from "@/components/enhanced-progress-logger"
import { StockAnalysisService } from "@/lib/api"
import { mockTreeDataList } from "@/data/mock-data"
import type { LogEntry } from "@/lib/progress-log-manager-class"

export default function Home() {
  const [stock, setStock] = useState("")
  const [market, setMarket] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])

  // 初始化时加载mock数据
  useEffect(() => {
    // 使用mock数据中的第一个数据项
    if (mockTreeDataList && mockTreeDataList.length > 0) {
      const mockData = mockTreeDataList[0];
      // 将mock数据转换为API响应格式
      const formattedMockData = {
        summary: mockData.tree.description,
        sentiment: "积极",
        treeData: mockData.tree,
        opportunities: ["数据中心高速光模块需求增长", "AI集群建设加速", "海外市场拓展成功"],
        risks: ["技术迭代风险", "国际贸易摩擦", "原材料价格波动"]
      };
      setResult(formattedMockData);
    }
  }, []);

  // 监听进度日志变化
  useEffect(() => {
    progressLogManager.addListener(setLogs)
    
    return () => {
      progressLogManager.removeListener(setLogs)
    }
  }, [])

  const handleCancelRequest = () => {
    StockAnalysisService.cancelRequest();
    setIsLoading(false);
    toast({
      title: "请求已取消",
      description: "股票分析请求已取消",
    });
  }

  const handleTestConnection = async () => {
    // 清空之前的日志
    progressLogManager.clearLogs()
    
    // 添加测试日志
    progressLogManager.addLog("测试连接", "开始测试API连接", "processing")
    
    // 重试机制配置
    const maxRetries = 3;
    const retryDelay = 2000; // 2秒
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        progressLogManager.addLog("测试连接", `第 ${attempt} 次尝试连接...`, "processing")
        
        // 使用您提供的请求体格式发送测试请求
        const testRequestBody = {
          sessionId: "0f38baad-ec05-40bf-a8f9-41098f327d73",
          traceId: `21222_${Date.now()}`,
          inputVariableValue: {
            stock: "300033",
            market: "33"
          },
          mode: "WORK_FLOW",
          flowId: "21222",
          releaseState: 0,
          debugStream: true
        };
        
        progressLogManager.addLog("测试连接", "准备发送请求到外部API", "processing")
        
        // 创建一个超时控制器
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30秒超时
        
        try {
          // 发送测试请求到外部API
          const response = await fetch('https://b2b-aicubes.myhexin.com/agent-studio/flow/run_by_flux', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer eyJhbGciOiJIUzUxMiJ9.eyJ1c2VyIjoie1wiaWRcIjoxNDUyLFwidXNlcm5hbWVcIjpcInpoYW5ncWlydWlcIn0iLCJqdGkiOiIxIn0.HDbL4YUZeaTfWHPpDeZ4vEEvhi-AAi4wi862vB5DhWgdPw1vZGv0zE8IOv3V3gp-sV4A2TSetXScOqv-F1pt8A',
              'Connection': 'keep-alive',
              'Cache-Control': 'no-cache'
            },
            body: JSON.stringify(testRequestBody),
            signal: controller.signal
          });
          
          clearTimeout(timeoutId);
          
          if (response.ok) {
            const responseText = await response.text();
            progressLogManager.addLog("测试连接", `API连接测试成功，响应大小: ${responseText.length} 字符`, "completed")
            
            // 尝试解析响应
            let jsonText = '';
            if (responseText.startsWith('data:')) {
              progressLogManager.addLog("测试连接", "检测到流式响应，开始解析", "processing")
              const lines = responseText.split('\n');
              const jsonLines = lines.filter(line => 
                line.startsWith('data:') && 
                !line.includes('[DONE]') &&
                line.trim().length > 5
              );
              
              if (jsonLines.length > 0) {
                progressLogManager.addLog("测试连接", `找到 ${jsonLines.length} 行有效数据`, "processing")
                for (let i = 0; i < jsonLines.length; i++) {
                  try {
                    const jsonStr = jsonLines[i].replace(/^data:\s*/, '');
                    const parsedData = JSON.parse(jsonStr);
                    if (parsedData.data && parsedData.data.response) {
                      jsonText = jsonStr;
                      progressLogManager.addLog("测试连接", `成功找到包含response的数据行`, "completed")
                      break;
                    }
                  } catch (e) {
                    // 继续尝试下一个
                  }
                }
              }
            } else {
              jsonText = responseText;
              progressLogManager.addLog("测试连接", "检测到非流式响应", "processing")
            }
            
            if (jsonText) {
              try {
                const data = JSON.parse(jsonText);
                const responseContent = data.data?.response?.text || '无文本内容';
                progressLogManager.addLog("测试连接", `成功解析响应数据: ${responseContent.substring(0, 100)}...`, "completed")
              } catch (e) {
                progressLogManager.addLog("测试连接", `响应解析失败: ${e instanceof Error ? e.message : '未知错误'}`, "error")
              }
            }
            
            toast({
              title: "连接测试",
              description: "API连接正常",
            });
            return; // 成功则退出重试循环
          } else {
            progressLogManager.addLog("测试连接", `API连接测试失败: ${response.status} ${response.statusText}`, "error")
            if (attempt === maxRetries) {
              toast({
                title: "连接测试",
                description: `API连接失败: ${response.status} ${response.statusText}`,
                variant: "destructive",
              });
            }
          }
        } catch (fetchError) {
          clearTimeout(timeoutId);
          
          let errorMessage = '未知错误';
          if (fetchError instanceof Error) {
            if (fetchError.name === 'AbortError') {
              errorMessage = '请求超时（30秒）';
            } else if (fetchError.message.includes('ERR_CONNECTION_CLOSED')) {
              errorMessage = '连接被服务器关闭，可能是网络问题或服务器拒绝连接';
            } else if (fetchError.message.includes('ERR_NETWORK')) {
              errorMessage = '网络错误，请检查网络连接';
            } else {
              errorMessage = fetchError.message;
            }
          }
          
          progressLogManager.addLog("测试连接", `API连接测试异常: ${errorMessage}`, "error")
          
          if (attempt === maxRetries) {
            toast({
              title: "连接测试",
              description: `连接测试失败: ${errorMessage}`,
              variant: "destructive",
            });
          }
        }
      } catch (error) {
        progressLogManager.addLog("测试连接", `测试过程异常: ${error instanceof Error ? error.message : '未知错误'}`, "error")
        
        if (attempt === maxRetries) {
          toast({
            title: "连接测试",
            description: `测试失败: ${error instanceof Error ? error.message : '未知错误'}`,
            variant: "destructive",
          });
        }
      }
      
      // 如果不是最后一次尝试，等待后重试
      if (attempt < maxRetries) {
        progressLogManager.addLog("测试连接", `等待 ${retryDelay/1000} 秒后重试...`, "processing")
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!stock.trim() || !market.trim()) {
      toast({
        title: "输入错误",
        description: "请输入股票代码和市场信息",
        variant: "destructive",
      })
      return
    }

    // 清空之前的日志
    progressLogManager.clearLogs()
    
    // 添加初始日志
    progressLogManager.addLog("初始化", `准备分析股票 ${stock} (${market})`, "processing")
    
    setIsLoading(true)
    
    try {
      // 使用API服务模块调用外部API
      const data = await StockAnalysisService.analyzeStock({ stock, market });
      setResult(data);
      
      toast({
        title: "分析完成",
        description: "成功获取股票分析数据",
      });
    } catch (error) {
      console.error('Error:', error);
      toast({
        title: "请求失败",
        description: error instanceof Error ? error.message : "无法获取股票分析数据，请稍后重试",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>股票分析工具</CardTitle>
          <CardDescription>
            输入股票代码和市场信息，获取基于AI的股票分析报告
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stock">股票代码</Label>
                <Input
                  id="stock"
                  placeholder="例如: AAPL, 000001"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="market">市场</Label>
                <Input
                  id="market"
                  placeholder="例如: US, CN, HK"
                  value={market}
                  onChange={(e) => setMarket(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button 
                type="button" 
                variant="outline"
                onClick={handleTestConnection}
                disabled={isLoading}
              >
                测试连接
              </Button>
              {isLoading && (
                <Button 
                  type="button" 
                  variant="destructive"
                  onClick={handleCancelRequest}
                >
                  取消请求
                </Button>
              )}
              <Button 
                type="submit" 
                className="flex-1" 
                disabled={isLoading}
              >
                {isLoading ? "分析中..." : "开始分析"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 增强版进度日志组件 - 支持时间线视图 */}
      <EnhancedProgressLogger logs={logs} isActive={isLoading} />

      {result && (
        <Card>
          <CardHeader>
            <CardTitle>分析结果</CardTitle>
            <CardDescription>
              {stock && market ? 
                `${stock} (${market}) 的分析结果` : 
                "示例数据展示（新易盛-300502）"
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataDisplay data={result} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
