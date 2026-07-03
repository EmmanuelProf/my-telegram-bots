export interface ChainEventProvider {
  name: string;
  webhookManagementUrl(): string | undefined;
}
