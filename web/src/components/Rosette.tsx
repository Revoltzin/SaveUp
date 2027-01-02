import { useId, type CSSProperties } from "react";

/**
 * Roseta de guilhochê, o traçado de segurança gravado em cédulas e títulos antigos.
 * Cada anel é uma única curva fechada, repetida com pequenas rotações.
 */
interface Ring {
    radius: number;
    amplitude: number;
    /** Ondas por volta. */
    lobes: number;
    /** Peso da segunda harmônica, que abre a trama. */
    harmonic: number;
    copies: number;
    opacity: number;
}

const RINGS: Ring[] = [
    { radius: 424, amplitude: 52, lobes: 18, harmonic: 0.35, copies: 12, opacity: 0.5 },
    { radius: 312, amplitude: 70, lobes: 12, harmonic: 0.3, copies: 14, opacity: 0.6 },
    { radius: 196, amplitude: 52, lobes: 10, harmonic: 0.25, copies: 12, opacity: 0.75 },
];

/** Para selos pequenos: menos linhas e traço mais grosso, senão a trama vira granulado. */
const SMALL_RINGS: Ring[] = [
    { radius: 312, amplitude: 70, lobes: 12, harmonic: 0.3, copies: 4, opacity: 0.8 },
    { radius: 196, amplitude: 52, lobes: 10, harmonic: 0.25, copies: 3, opacity: 0.9 },
];

const STEPS = 900;

function ringPath({ radius, amplitude, lobes, harmonic }: Ring): string {
    const points: string[] = [];
    for (let i = 0; i < STEPS; i++) {
        const angle = (i / STEPS) * Math.PI * 2;
        const wave = Math.sin(lobes * angle) + harmonic * Math.sin(2 * lobes * angle);
        const r = radius + amplitude * wave;
        points.push(`${(r * Math.cos(angle)).toFixed(1)} ${(r * Math.sin(angle)).toFixed(1)}`);
    }
    return `M${points.join("L")}Z`;
}

const LARGE = {
    rings: RINGS,
    paths: RINGS.map(ringPath),
    stroke: 0.9,
    viewBox: "-500 -500 1000 1000",
};
const SMALL = {
    rings: SMALL_RINGS,
    paths: SMALL_RINGS.map(ringPath),
    stroke: 3.4,
    viewBox: "-410 -410 820 820",
};

interface RosetteProps {
    className?: string;
    style?: CSSProperties;
    /** Texto gravado no centro. */
    label?: string;
    /** Para selos de até uns 200 px. */
    small?: boolean;
}

export function Rosette({ className, style, label = "S", small = false }: RosetteProps) {
    const id = useId();
    const { rings, paths, stroke, viewBox } = small ? SMALL : LARGE;

    return (
        <svg viewBox={viewBox} className={className} style={style} aria-hidden="true">
            <defs>
                {paths.map((d, i) => (
                    <path key={i} id={`${id}-${i}`} d={d} />
                ))}
            </defs>
            <g fill="none" stroke="currentColor" strokeWidth={stroke}>
                {rings.map((ring, i) => (
                    <g key={i} opacity={ring.opacity}>
                        {Array.from({ length: ring.copies }, (_, copy) => (
                            <use
                                key={copy}
                                href={`#${id}-${i}`}
                                transform={`rotate(${(copy * 360) / (ring.lobes * ring.copies)})`}
                            />
                        ))}
                    </g>
                ))}
                <circle r="122" />
                <circle r="116" strokeWidth={small ? 4 : 2} />
            </g>
            <text
                y="52"
                textAnchor="middle"
                fill="currentColor"
                fontSize="156"
                className="font-display"
            >
                {label}
            </text>
        </svg>
    );
}
