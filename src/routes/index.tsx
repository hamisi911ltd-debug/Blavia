import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowRight,
  CarFront,
  FileCheck2,
  Instagram,
  PackageCheck,
  Phone,
  Ship,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import portImage from "@/assets/speedmove-logistics-port.webp";

const phoneNumber = "+254 732 025 526";
const phoneLink = "tel:+254732025526";
const instagramLink = "https://www.instagram.com/speedmovelogistics_ltd/";
const erpLoginLink = "https://speedmove-erp.hamisi-911-ltd.workers.dev";

const services = [
  {
    number: "01",
    title: "Customs clearing",
    description: "Customs-clearing solutions for your import enquiry.",
    icon: FileCheck2,
  },
  {
    number: "02",
    title: "Freight forwarding",
    description: "Freight-forwarding support for your shipment enquiry.",
    icon: Ship,
  },
  {
    number: "03",
    title: "Vehicle imports",
    description: "Vehicle-import enquiries, discussed directly with the team.",
    icon: CarFront,
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "Customs Clearing & Freight Forwarding | Speedmove Logistics",
      },
      {
        name: "description",
        content:
          "Explore customs-clearing, freight-forwarding and vehicle-import support from SPEEDMOVE LOGISTICS LTD. Request a quote or ask about a shipment.",
      },
      {
        property: "og:title",
        content: "Customs Clearing & Freight Forwarding | Speedmove Logistics",
      },
      {
        property: "og:description",
        content:
          "Customs clearing, freight forwarding and vehicle-import enquiries from SPEEDMOVE LOGISTICS LTD.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [service, setService] = useState("Customs clearing");
  const [quoteTextLink, setQuoteTextLink] = useState<string | null>(null);
  const [trackingReference, setTrackingReference] = useState("");
  const [trackingTextLink, setTrackingTextLink] = useState<string | null>(null);

  function prepareQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const contact = String(formData.get("contact") ?? "").trim();
    const details = String(formData.get("details") ?? "").trim();

    if (!name || !contact || !details) return;

    const body = `Hello Speedmove, my name is ${name}. I am enquiring about ${service.toLowerCase()}. ${details}. Please reach me at ${contact}.`;
    setQuoteTextLink(`sms:+254732025526?body=${encodeURIComponent(body)}`);
  }

  function prepareTrackingRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const reference = String(formData.get("tracking-reference") ?? "").trim();

    if (!reference) return;

    setTrackingReference(reference);
    const body = `Hello Speedmove, I would like an update on shipment reference ${reference}.`;
    setTrackingTextLink(`sms:+254732025526?body=${encodeURIComponent(body)}`);
  }

  return (
    <main>
      <header className="site-header">
        <div className="site-shell flex min-h-[4.5rem] items-center justify-between gap-4">
          <a href="#top" aria-label="Speedmove Logistics home" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-sm bg-primary text-primary-foreground">
              <PackageCheck aria-hidden="true" className="size-5" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold">SPEEDMOVE</span>
              <span className="mt-1 text-[0.62rem] font-semibold uppercase text-muted-foreground">
                Logistics Ltd.
              </span>
            </span>
          </a>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            <a className="text-sm font-medium text-foreground/80 transition-colors hover:text-primary" href="#services">
              Services
            </a>
            <a className="text-sm font-medium text-foreground/80 transition-colors hover:text-primary" href="#quote">
              Get a quote
            </a>
            <a className="text-sm font-medium text-foreground/80 transition-colors hover:text-primary" href="#tracking">
              Track a shipment
            </a>
            <a
              className="text-sm font-medium text-foreground/80 transition-colors hover:text-primary"
              href={erpLoginLink}
              target="_blank"
              rel="noreferrer"
            >
              Client/Staff Login
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <a href={erpLoginLink} target="_blank" rel="noreferrer">
                Login
              </a>
            </Button>
            <Button asChild size="sm">
              <a href="#quote">
                <span className="hidden sm:inline">Talk to our team</span>
                <span className="sm:hidden">Get a quote</span>
                <ArrowRight aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      </header>

      <section id="top" className="hero-section text-hero" aria-labelledby="hero-title">
        <img
          className="hero-photo"
          src={portImage}
          alt="Freight truck and shipping containers at a port"
          fetchPriority="high"
        />
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-content">
          <div className="max-w-2xl">
            <p className="eyebrow hero-eyebrow text-hero">SPEEDMOVE LOGISTICS LTD.</p>
            <h1
              id="hero-title"
              className="mt-5 max-w-[13ch] font-display text-4xl font-bold leading-[1.08] sm:text-5xl md:text-6xl"
            >
              Customs clearing &amp; freight forwarding.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-hero/85 sm:text-lg">
              Customs-clearing solutions, freight forwarding and vehicle-import enquiries.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-sm">
                <a href="#quote">
                  Request a quote
                  <ArrowRight aria-hidden="true" />
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-sm border-hero/50 bg-hero/10 text-hero hover:bg-hero/20 hover:text-hero"
              >
                <a href="#tracking">
                  Track a shipment
                  <ArrowDownRight aria-hidden="true" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Speedmove services" className="border-b border-border bg-background">
        <div className="site-shell service-index divide-x divide-border">
          {services.map((item) => (
            <a
              key={item.number}
              href="#services"
              className="flex min-h-20 items-center justify-center gap-3 px-3 text-center text-sm font-semibold text-foreground transition-colors hover:text-primary sm:gap-4"
            >
              <span className="font-mono text-xs text-primary">{item.number}</span>
              <span>{item.title}</span>
            </a>
          ))}
        </div>
      </section>

      <section id="services" className="section-pad bg-background" aria-labelledby="services-title">
        <div className="site-shell">
          <div className="max-w-2xl">
            <p className="eyebrow text-primary">Our services</p>
            <h2 id="services-title" className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
              The right support for your next move.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Choose a service to start with. The Speedmove team can discuss the details of your shipment.
            </p>
          </div>

          <div className="mt-12 grid gap-10 border-t border-border pt-8 md:grid-cols-3 md:gap-8">
            {services.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.number} className="border-l-2 border-primary pl-5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs text-muted-foreground">{item.number}</span>
                    <Icon aria-hidden="true" className="size-5 text-secondary" />
                  </div>
                  <h3 className="mt-6 font-display text-xl font-bold">{item.title}</h3>
                  <p className="mt-3 max-w-xs text-sm leading-6 text-muted-foreground">{item.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="quote" className="section-pad border-y border-border bg-muted/60" aria-labelledby="quote-title">
        <div className="site-shell grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="max-w-lg">
            <p className="eyebrow text-primary">Quote enquiry</p>
            <h2 id="quote-title" className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
              Tell us what you&apos;re moving.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Share a few details and prepare a message for the Speedmove team.
            </p>
            <a href={phoneLink} className="mt-8 inline-flex items-center gap-3 font-semibold text-foreground hover:text-primary">
              <span className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground">
                <Phone aria-hidden="true" className="size-4" />
              </span>
              <span>
                <span className="block text-xs font-medium text-muted-foreground">Call Speedmove</span>
                <span className="mt-1 block">{phoneNumber}</span>
              </span>
            </a>
          </div>

          <form onSubmit={prepareQuote} className="grid gap-5 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="quote-name">Your name</Label>
                <Input className="form-control" id="quote-name" name="name" autoComplete="name" required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="quote-contact">Phone or email</Label>
                <Input
                  className="form-control"
                  id="quote-contact"
                  name="contact"
                  autoComplete="email"
                  placeholder="How can we reach you?"
                  required
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="quote-service">Service</Label>
              <Select value={service} onValueChange={setService}>
                <SelectTrigger id="quote-service" className="form-control">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Customs clearing">Customs clearing</SelectItem>
                  <SelectItem value="Freight forwarding">Freight forwarding</SelectItem>
                  <SelectItem value="Vehicle import">Vehicle import</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="quote-details">Shipment details</Label>
              <Textarea
                className="min-h-28 resize-y bg-card text-base"
                id="quote-details"
                name="details"
                placeholder="What are you importing or shipping?"
                required
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" size="lg" className="rounded-sm">
                Prepare quote request
                <ArrowRight aria-hidden="true" />
              </Button>
              <a
                href={instagramLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"
              >
                <Instagram aria-hidden="true" className="size-4" />
                Instagram message
              </a>
            </div>

            {quoteTextLink ? (
              <div aria-live="polite" className="border-l-2 border-secondary pl-4">
                <p className="text-sm font-semibold">Your quote message is ready.</p>
                <a href={quoteTextLink} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:underline">
                  Continue in messages
                  <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </div>
            ) : null}
          </form>
        </div>
      </section>

      <section id="tracking" className="tracking-band section-pad" aria-labelledby="tracking-title">
        <div className="site-shell grid items-center gap-10 lg:grid-cols-[1fr_0.9fr] lg:gap-20">
          <div className="max-w-xl">
            <p className="eyebrow text-hero">Shipment enquiry</p>
            <h2 id="tracking-title" className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
              Need an update on a shipment?
            </h2>
            <p className="mt-4 text-base leading-7 text-hero/80">
              Share your reference with Speedmove and ask the team for an update.
            </p>
            <p className="mt-5 text-sm leading-6 text-hero/75">
              No live carrier status is shown here.
            </p>
          </div>

          <div className="border-t border-hero/25 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <form onSubmit={prepareTrackingRequest} className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-2">
                <Label htmlFor="tracking-reference">Shipment reference</Label>
                <Input
                  className="tracking-field"
                  id="tracking-reference"
                  name="tracking-reference"
                  placeholder="Enter your reference"
                  required
                />
              </div>
              <Button type="submit" variant="outline" size="lg" className="mt-auto rounded-sm border-hero/50 bg-hero text-foreground hover:bg-hero/90">
                Request update
                <ArrowRight aria-hidden="true" />
              </Button>
            </form>

            {trackingTextLink ? (
              <div aria-live="polite" className="mt-5 border-l-2 border-primary pl-4">
                <p className="text-sm font-semibold">Reference {trackingReference} is ready to share.</p>
                <a href={trackingTextLink} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-hero underline-offset-4 hover:underline">
                  Text Speedmove about this shipment
                  <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <footer className="site-footer py-8">
        <div className="site-shell flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg font-bold">SPEEDMOVE LOGISTICS LTD.</p>
            <p className="mt-1 text-sm text-hero/70">Customs clearing · Freight forwarding · Vehicle imports</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <a href={phoneLink} className="inline-flex items-center gap-2 hover:text-primary">
              <Phone aria-hidden="true" className="size-4" />
              {phoneNumber}
            </a>
            <a href={instagramLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-primary">
              <Instagram aria-hidden="true" className="size-4" />
              Instagram
            </a>
            <a href={erpLoginLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-primary">
              Client/Staff Login
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
