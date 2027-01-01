import path from "node:path";
import { Router, static as serveStatic } from "express";

/** Entrega o site compilado. Deve vir depois das rotas da API. */
export function serveWeb(directory: string) {
    const router = Router();

    // O Vite põe um hash no nome destes arquivos: conteúdo novo, nome novo.
    router.use(
        "/assets",
        serveStatic(path.join(directory, "assets"), { immutable: true, maxAge: "1y" }),
    );
    router.use(serveStatic(directory, { index: false, cacheControl: false }));

    // As rotas do site existem só no navegador: todas recebem a mesma página.
    router.get("/{*path}", (req, res, next) => {
        const isPage = !/^\/api(\/|$)/.test(req.path) && !path.extname(req.path);
        if (!isPage || !req.accepts("html")) return next();
        res.set("Cache-Control", "no-cache");
        res.sendFile("index.html", { root: directory });
    });

    return router;
}
