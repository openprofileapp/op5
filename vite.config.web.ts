import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
    plugins: [
        react(),
        tailwindcss()
    ],

    root: "src/frontend",

    build: {
        outDir: "../../dist/src/frontend",
        emptyOutDir: false,
        rollupOptions: {
            input: {
                main: "main.html",
                studio: "studio.html",
                support: "support.html"
            },
            output: {
                entryFileNames: "assets/[hash].js",
                chunkFileNames: "assets/[hash].js",
                assetFileNames: "assets/[hash][extname]"
            }
        }
    }
});