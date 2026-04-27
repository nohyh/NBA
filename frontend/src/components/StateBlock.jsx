import { AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

const StateBlock = ({
  type = "empty",
  title,
  onRetry,
  className = "",
}) => {
  const isLoading = type === "loading"
  const isError = type === "error"

  return (
    <div className={`flex min-h-32 flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground ${className}`}>
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin" />
      ) : isError ? (
        <AlertCircle className="h-6 w-6 text-destructive" />
      ) : null}

      <p className="font-medium text-foreground">
        {title || (isLoading ? "加载中..." : isError ? "加载失败" : "暂无数据")}
      </p>

      {isError && onRetry ? (
        <Button variant="outline" size="sm" onClick={() => onRetry()}>
          重试
        </Button>
      ) : null}
    </div>
  )
}

export default StateBlock
