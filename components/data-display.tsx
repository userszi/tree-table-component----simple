"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"
import { TreeNode } from "@/types/tree-table"
import TreeTable from "./tree-table"
import MindMap from "./mind-map"

interface DataDisplayProps {
  data: any
}

export default function DataDisplay({ data }: DataDisplayProps) {
  const [viewMode, setViewMode] = useState<"mindmap" | "table">("mindmap")
  
  const handleNodeClick = (node: any) => {
    console.log("Node clicked:", node)
  }

  const handlePdfReferenceClick = (reference: any) => {
    console.log("PDF reference clicked:", reference)
    // 这里可以添加打开PDF的逻辑
    if (reference.url) {
      window.open(reference.url, '_blank')
    }
  }

  const handleImageClick = (image: any) => {
    console.log("Image clicked:", image)
    // 这里可以添加查看大图的逻辑
    if (image.url) {
      window.open(image.url, '_blank')
    }
  }

  const handleAddNote = (nodeId: string) => {
    console.log("Add note for node:", nodeId)
    // 这里可以添加添加备注的逻辑
  }

  if (!data) return null

  return (
    <div className="w-full space-y-4">
      {data.summary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              分析摘要
              {data.sentiment === "positive" && <TrendingUp className="h-5 w-5 text-green-500" />}
              {data.sentiment === "negative" && <TrendingDown className="h-5 w-5 text-red-500" />}
              {data.sentiment === "neutral" && <Minus className="h-5 w-5 text-gray-500" />}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{data.summary}</p>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="analysis" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="analysis">分析结果</TabsTrigger>
          <TabsTrigger value="opportunities">机会</TabsTrigger>
          <TabsTrigger value="risks">风险</TabsTrigger>
        </TabsList>
        
        <TabsContent value="analysis" className="space-y-4">
          {data.treeData && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>详细分析</CardTitle>
                    <CardDescription>
                      {viewMode === "mindmap" ? "思维导图形式展示分析结果" : "树形表格形式展示分析结果"}，点击节点可展开/收起子项，点击PDF或图片链接可查看相关资源
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant={viewMode === "mindmap" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setViewMode("mindmap")}
                    >
                      思维导图
                    </Button>
                    <Button
                      variant={viewMode === "table" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setViewMode("table")}
                    >
                      树形表格
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className={viewMode === "mindmap" ? "h-[800px]" : ""}>
                  {viewMode === "mindmap" ? (
                    <MindMap 
                      data={data.treeData}
                      onNodeClick={handleNodeClick}
                      onPdfReferenceClick={handlePdfReferenceClick}
                      onImageClick={handleImageClick}
                      onAddNote={handleAddNote}
                    />
                  ) : (
                    <TreeTable 
                      data={data.treeData}
                      onNodeClick={handleNodeClick}
                      onPdfReferenceClick={handlePdfReferenceClick}
                      onImageClick={handleImageClick}
                      onAddNote={handleAddNote}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
        
        <TabsContent value="opportunities" className="space-y-4">
          {data.opportunities && data.opportunities.length > 0 ? (
            data.opportunities.map((item: any, index: number) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">{item.description}</p>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">暂无机会点分析</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
        
        <TabsContent value="risks" className="space-y-4">
          {data.risks && data.risks.length > 0 ? (
            data.risks.map((item: any, index: number) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">{item.description}</p>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">暂无风险点分析</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {data.metadata && (
        <Card>
          <CardHeader>
            <CardTitle>分析信息</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">股票代码:</span> {data.metadata.stock}
              </div>
              <div>
                <span className="font-medium">市场:</span> {data.metadata.market}
              </div>
              <div>
                <span className="font-medium">分析时间:</span> {new Date(data.metadata.timestamp).toLocaleString()}
              </div>
              <div>
                <span className="font-medium">数据源:</span> {data.metadata.source || "AI分析"}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}