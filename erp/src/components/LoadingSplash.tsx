const logo = "/branding/blavia-logo.png";

export const LoadingSplash = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-4">
      <img
        src={logo}
        alt="Blavia Finance"
        className="h-28 w-28 animate-spin rounded-2xl shadow-card [animation-duration:1.4s]"
      />
      <p className="text-sm font-medium text-muted-foreground">Loading Blavia Finance…</p>
    </div>
  </div>
);
