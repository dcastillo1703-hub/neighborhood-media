"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { RestaurantPicker } from "@/components/layout/restaurant-picker";
import { meamaClient, meamaSettings, seededClientSettings } from "@/data/seed";
import { useClientSettings } from "@/lib/repositories/use-client-settings";
import { useClients } from "@/lib/repositories/use-clients";
import { Client, ClientSettings } from "@/types";

type ClientContextValue = {
  clients: Client[];
  activeClient: Client;
  activeSettings: ClientSettings;
  setActiveClientId: (clientId: string) => void;
  ready: boolean;
};

const ClientContext = createContext<ClientContextValue>({
  clients: [meamaClient],
  activeClient: meamaClient,
  activeSettings: meamaSettings,
  setActiveClientId: () => undefined
  ,
  ready: false
});

export function ClientProvider({ children }: { children: ReactNode }) {
  const { clients, setClients, error, ready: clientsReady } = useClients();
  const [activeClientId, setActiveClientId] = useState("");
  const activeClient = useMemo(
    () => clients.find((client) => client.id === activeClientId) ?? clients[0] ?? meamaClient,
    [activeClientId, clients]
  );
  const { settings: activeSettings, ready: settingsReady } = useClientSettings(activeClient.id);


  const fallbackSettings =
    seededClientSettings.find((settings) => settings.clientId === activeClient.id) ?? meamaSettings;

  const value = useMemo(
    () => ({
      clients: clients.filter(client => client.status !== "Archived"),
      activeClient,
      activeSettings: activeSettings ?? fallbackSettings,
      setActiveClientId,
      ready: clientsReady && settingsReady
    }),
    [activeClient, activeSettings, clients, clientsReady, fallbackSettings, settingsReady]
  );

  if (!clientsReady) return <p className="p-8">Loading restaurants…</p>;
  if (error) return <p role="alert" className="p-8">Couldn’t load restaurants. Refresh to retry.</p>;
  if (!clients.some(client => client.id === activeClientId && client.status !== "Archived")) {
    return <RestaurantPicker clients={clients} onSelect={setActiveClientId} onSave={client => setClients(current => [...current.filter(item => item.id !== client.id), client])} />;
  }

  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
}

export function useActiveClient() {
  return useContext(ClientContext);
}
