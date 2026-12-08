import { redirect } from "next/navigation";

// Los domicilios ahora se ven en el inicio de Vender ("Domicilios de hoy"); se vende en /pos/domicilio.
export default function DomiciliosPage() {
  redirect("/pos");
}
