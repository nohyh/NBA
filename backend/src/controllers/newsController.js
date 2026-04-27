const prisma = require('../utils/prisma');

const getNews = async (req, res) => {
    const news = await prisma.news.findMany({
        orderBy: {
            createdAt: 'desc'
        },
        take: 20
    })
    return res.status(200).json({ news })
}

module.exports = { getNews }
