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

const PATHS = RINGS.map(ringPath);

interface RosetteProps {
    className?: string;
    style?: CSSProperties;
    /** Texto gravado no centro. */
    label?: string;
}

export function Rosette({ className, style, label = "S" }: RosetteProps) {
    const id = useId();

    return (
        <svg viewBox="-500 -500 1000 1000" className={className} style={style} aria-hidden="true">
            <defs>
                {PATHS.map((d, i) => (
                    <path key={i} id={`${id}-${i}`} d={d} />
                ))}
            </defs>
            <g fill="none" stroke="currentColor" strokeWidth="0.9">
                {RINGS.map((ring, i) => (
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
                <circle r="116" strokeWidth="2" />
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
