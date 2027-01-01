import { Rosette } from "./Rosette";

/** A roseta vai sendo gravada, em sentido horário, conforme a pessoa guarda. */
export function ProgressSeal({ progress, label }: { progress: number; label: string }) {
    const mask = `conic-gradient(#000 ${progress}%, transparent ${progress}%)`;

    return (
        <div
            role="img"
            aria-label={`${progress}% ${label}`}
            className="relative mx-auto size-72 text-green-line lg:size-96"
        >
            <Rosette label="" className="absolute inset-0 opacity-25" />
            <Rosette label="" className="absolute inset-0" style={{ maskImage: mask }} />
            <span className="absolute inset-0 grid place-items-center font-display text-2xl text-paper lg:text-4xl">
                {progress}%
            </span>
        </div>
    );
}
