"use client";

export type KeypadProps = {
  onKey: (key: string) => void;
  disabled?: boolean;
};

const KEYS: Array<{ digit: string; letters: string; label: string }> = [
  { digit: "1", letters: "", label: "1" },
  { digit: "2", letters: "ABC", label: "2 A B C" },
  { digit: "3", letters: "DEF", label: "3 D E F" },
  { digit: "4", letters: "GHI", label: "4 G H I" },
  { digit: "5", letters: "JKL", label: "5 J K L" },
  { digit: "6", letters: "MNO", label: "6 M N O" },
  { digit: "7", letters: "PQRS", label: "7 P Q R S" },
  { digit: "8", letters: "TUV", label: "8 T U V" },
  { digit: "9", letters: "WXYZ", label: "9 W X Y Z" },
  { digit: "*", letters: "", label: "Star" },
  { digit: "0", letters: "+", label: "0 plus" },
  { digit: "#", letters: "", label: "Hash" },
];

/** The 3×4 telephone keypad with the classic letter groups under each digit. */
export function Keypad({ onKey, disabled = false }: KeypadProps) {
  return (
    <div className="keypad" role="group" aria-label="Keypad">
      {KEYS.map((key) => (
        <button
          key={key.digit}
          type="button"
          className="key"
          aria-label={key.label}
          disabled={disabled}
          onClick={() => onKey(key.digit)}
        >
          <span className="key-digit">{key.digit}</span>
          <span className="key-letters" aria-hidden="true">
            {key.letters || "\u00A0"}
          </span>
        </button>
      ))}
    </div>
  );
}
