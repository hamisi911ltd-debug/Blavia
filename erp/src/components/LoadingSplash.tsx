const logo = "/branding/blavia-logo.png";

export const LoadingSplash = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-4">
      <img
        src={logo}
        alt="Blavia Finance"
        className="h-16 w-16 animate-spin rounded-md bg-white p-1.5 shadow-card [animation-duration:1.4s]"
      />
      <p className="text-sm font-medium text-muted-foreground">Loading Blavia Finance…</p>
    </div>
  </div>
);
