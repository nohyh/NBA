import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { useNews } from "@/hooks/useNews"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import SafeImage from "@/components/SafeImage"
import StateBlock from "@/components/StateBlock"

const NewsCarousel = () => {
    const { data: news, isLoading, isError, refetch } = useNews()

    if (isLoading) {
        return <Skeleton className="h-[360px] w-full rounded-3xl" />
    }

    if (isError) {
        return (
            <Card className="h-[360px] overflow-hidden border bg-white/80 shadow-sm">
                <StateBlock
                    type="error"
                    title="新闻图片加载失败"
                    onRetry={refetch}
                    className="h-full"
                />
            </Card>
        )
    }

    if (!news?.length) {
        return (
            <Card className="h-[360px] overflow-hidden border bg-white/80 shadow-sm">
                <StateBlock title="暂无新闻图片" className="h-full" />
            </Card>
        )
    }

    return (
        <Card className="h-[360px] overflow-hidden border bg-white/80 shadow-sm">
            <Carousel opts={{ align: "start", loop: true }} className="h-full">
                <CarouselContent className="h-full">
                    {news.map((item) => (
                        <CarouselItem key={item.id} className="relative h-[360px]">
                            <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex h-full items-center justify-center bg-muted/40"
                            >
                                <SafeImage
                                    src={item.imageUrl}
                                    alt={item.title}
                                    fallback="news"
                                    className="max-h-full max-w-full object-contain"
                                    loading="lazy"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                                <div className="absolute bottom-0 left-0 right-0 p-6">
                                    <p className="text-white text-lg font-semibold line-clamp-2">
                                        {item.title}
                                    </p>
                                </div>
                            </a>
                        </CarouselItem>
                    ))}
                </CarouselContent>
                <CarouselPrevious className="left-4" />
                <CarouselNext className="right-4" />
            </Carousel>
        </Card>
    )
}

export default NewsCarousel
