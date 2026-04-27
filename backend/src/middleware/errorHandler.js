function errorHandler(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    const rawStatus = error.statusCode || error.status || 500;
    const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
    const code = error.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR");
    const message = status >= 500 ? "Internal server error" : error.message || "Request failed";

    if (status >= 500) {
        console.error(error);
    }
    //服务端调试

    return res.status(status).json({ message, code });
}

module.exports = errorHandler;
