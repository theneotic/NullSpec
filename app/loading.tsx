export default function Loading() {
  return (
    <div className="shell section">
      <div
        style={{
          height: 28,
          width: 220,
          borderRadius: 6,
          background: "var(--surface-alt)",
          marginBottom: 20,
        }}
      />
      <div className="grid-phones">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="phone-card"
            style={{ minHeight: 280, background: "var(--surface)" }}
          >
            <div className="phone-art" />
            <div style={{ height: 12, width: "40%", borderRadius: 4, background: "var(--surface-alt)", marginBottom: 8 }} />
            <div style={{ height: 16, width: "80%", borderRadius: 4, background: "var(--surface-alt)", marginBottom: 10 }} />
            <div style={{ height: 12, width: "65%", borderRadius: 4, background: "var(--surface-alt)" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
