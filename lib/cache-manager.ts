export interface CachedAnalysis {
  id: string
  stock: string
  market: string
  timestamp: number
  data: any
  title: string
}

class CacheManager {
  private readonly STORAGE_KEY = 'stock-analysis-cache'
  private readonly MAX_CACHE_SIZE = 20 // 最多缓存20条记录

  // 获取所有缓存的分析结果
  getCachedAnalyses(): CachedAnalysis[] {
    try {
      const cached = localStorage.getItem(this.STORAGE_KEY)
      return cached ? JSON.parse(cached) : []
    } catch (error) {
      console.error('Failed to get cached analyses:', error)
      return []
    }
  }

  // 保存分析结果到缓存
  saveAnalysis(analysis: CachedAnalysis): void {
    try {
      const cached = this.getCachedAnalyses()
      
      // 检查是否已存在相同的股票分析
      const existingIndex = cached.findIndex(item => item.stock === analysis.stock)
      
      if (existingIndex >= 0) {
        // 更新现有记录
        cached[existingIndex] = analysis
      } else {
        // 添加新记录
        cached.unshift(analysis) // 新记录放在最前面
        
        // 限制缓存大小
        if (cached.length > this.MAX_CACHE_SIZE) {
          cached.splice(this.MAX_CACHE_SIZE)
        }
      }
      
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(cached))
    } catch (error) {
      console.error('Failed to save analysis:', error)
    }
  }

  // 根据ID删除分析结果
  deleteAnalysis(id: string): void {
    try {
      const cached = this.getCachedAnalyses()
      const filtered = cached.filter(item => item.id !== id)
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered))
    } catch (error) {
      console.error('Failed to delete analysis:', error)
    }
  }

  // 根据股票代码获取分析结果
  getAnalysisByStock(stock: string): CachedAnalysis | null {
    const cached = this.getCachedAnalyses()
    return cached.find(item => item.stock === stock) || null
  }

  // 清空所有缓存
  clearAll(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY)
    } catch (error) {
      console.error('Failed to clear cache:', error)
    }
  }

  // 生成唯一ID
  generateId(): string {
    return `analysis_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

export const cacheManager = new CacheManager()
