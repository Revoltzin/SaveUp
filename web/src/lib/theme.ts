/** As cores de cada tema ficam em index.css; `swatch` é a amostra mostrada no perfil. */
export const THEMES = [
    { id: "verde", label: "Verde", swatch: "#10291f", accent: "#9dbcaa" },
    { id: "marinho", label: "Azul-marinho", swatch: "#111f36", accent: "#a3b8d6" },
    { id: "bordo", label: "Bordô", swatch: "#2f1219", accent: "#d4b896" },
    { id: "grafite", label: "Grafite", swatch: "#1a1c1e", accent: "#b9bfc4" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

const STORAGE_KEY = "saveup:tema";
const DEFAULT = THEMES[0];

/** Fica só neste navegador, para valer já na primeira tela, antes de a pessoa entrar. */
export function readTheme(): ThemeId {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return (THEMES.find(({ id }) => id === stored) ?? DEFAULT).id;
    } catch {
        return DEFAULT.id;
    }
}

export function applyTheme(id: ThemeId) {
    const { swatch } = THEMES.find((theme) => theme.id === id) ?? DEFAULT;
    document.documentElement.dataset.theme = id;
    // Cor da barra do navegador no celular.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", swatch);
}

export function saveTheme(id: ThemeId) {
    applyTheme(id);
    try {
        localStorage.setItem(STORAGE_KEY, id);
    } catch {
        // Navegação privada ou armazenamento cheio: vale até recarregar.
    }
}

export function clearTheme() {
    applyTheme(DEFAULT.id);
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Sem acesso ao armazenamento, também não há o que apagar.
    }
}
