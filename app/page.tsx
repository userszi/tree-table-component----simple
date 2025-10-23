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
    
    try {
      progressLogManager.addLog("测试连接", "通过内部API测试外部服务连接", "processing")
      
      // 通过我们自己的API接口测试连接，而不是直接调用外部API
      const response = await fetch('/api/stock-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stock: "300033", // 测试用的股票代码
          market: "33"     // 测试用的市场代码
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        progressLogManager.addLog("测试连接", "API连接测试成功，外部服务正常", "completed")
        
        toast({
          title: "连接测试",
          description: "API连接正常，外部服务可访问",
        });
      } else {
        const errorData = await response.json();
        progressLogManager.addLog("测试连接", `API连接测试失败: ${response.status} ${response.statusText}`, "error")
        
        toast({
          title: "连接测试",
          description: `API连接失败: ${errorData.error || response.statusText}`,
          variant: "destructive",
        });
      }
    } catch (error) {
      let errorMessage = '未知错误';
      if (error instanceof Error) {
        if (error.message.includes('fetch')) {
          errorMessage = '网络连接失败，请检查网络连接';
        } else {
          errorMessage = error.message;
        }
      }
      
      progressLogManager.addLog("测试连接", `API连接测试异常: ${errorMessage}`, "error")
      
      toast({
        title: "连接测试",
        description: `连接测试失败: ${errorMessage}`,
        variant: "destructive",
      });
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
