import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import "@/components/flight/flight.css";
import "@/components/flight/gate.css";
import { DroneGate } from "@/components/flight/drone-gate";
import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <DroneGate brand={<Logo />}>{children}</DroneGate>;
}
