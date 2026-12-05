interface CircularStampProps {
  text?: string;
  className?: string;
}

export default function CircularStamp({
  text = 'WE CREATE BEAUTY AND BESPOKE HAIR ARTISTRY · ',
  className = '',
}: CircularStampProps) {
  return (
    <svg
      viewBox="0 0 220 220"
      className={`animate-stamp-spin pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <path
          id="aureliaCirclePath"
          d="M 110, 110 m -84, 0 a 84,84 0 1,1 168,0 a 84,84 0 1,1 -168,0"
        />
      </defs>
      <text
        fill="#7A6D64"
        fontSize="10.2"
        fontWeight="500"
        letterSpacing="4.6"
        className="font-sans uppercase"
      >
        <textPath href="#aureliaCirclePath" startOffset="0%">
          {text}
        </textPath>
      </text>
    </svg>
  );
}
