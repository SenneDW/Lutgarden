import type { Animal } from "@lutgarden/koehandel";
import { animalIcon } from "./images";
import type { Part } from "./sentences";

/** An animal's head, small enough to stand in a line of text. */
export function AnimalIcon({
  animal,
  className = "size-6",
}: {
  animal: Animal;
  className?: string;
}) {
  return (
    <img
      src={animalIcon(animal)}
      alt=""
      draggable={false}
      className={`inline-block shrink-0 object-contain ${className}`}
    />
  );
}

/** A sentence, with a little picture in front of every animal in it. */
export function Sentence({ parts }: { parts: readonly Part[] }) {
  return parts.map((part, i) => {
    // The pieces of a sentence never change places.
    const key = `${i}`;
    if (typeof part === "string") return <span key={key}>{part}</span>;
    return (
      <span key={key} className="whitespace-nowrap">
        <AnimalIcon
          animal={part.animal}
          className="mr-0.5 size-[1.5em] align-[-0.4em]"
        />
        {part.text}
      </span>
    );
  });
}
