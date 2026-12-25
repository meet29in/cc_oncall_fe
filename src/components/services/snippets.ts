/* What to paste into each monitoring tool to have its alerts open incidents. */

export interface Snippet {
  id: string;
  name: string;
  /** Where it goes. */
  steps: string;
  blocks: { label: string; text: string }[];
}

export function snippetsFor(origin: string, key: string): Snippet[] {
  const url = `${origin}/api/v1/alerts`;
  return [
    {
      id: "prometheus",
      name: "Prometheus",
      steps: "Add this receiver to alertmanager.yml and send a route to it. Each Alertmanager group becomes one incident, which resolves when the group does.",
      blocks: [
        {
          label: "alertmanager.yml",
          text: `receivers:
  - name: on-call
    webhook_configs:
      - url: ${url}?format=prometheus
        send_resolved: true
        http_config:
          authorization:
            credentials: ${key}`,
        },
      ],
    },
    {
      id: "datadog",
      name: "Datadog",
      steps: "Add a webhook under Integrations, Webhooks. Then mention it in a monitor’s message, for the alert and for its recovery.",
      blocks: [
        { label: "URL", text: `${url}?format=datadog` },
        { label: "Custom headers", text: `{"X-Integration-Key": "${key}"}` },
        {
          label: "Payload",
          text: `{
  "title": "$EVENT_TITLE",
  "aggreg_key": "$AGGREG_KEY",
  "alert_transition": "$ALERT_TRANSITION",
  "alert_type": "$ALERT_TYPE",
  "priority": "$ALERT_PRIORITY"
}`,
        },
      ],
    },
    {
      id: "cloudwatch",
      name: "CloudWatch",
      steps:
        "Add an HTTPS subscription with this address to the SNS topic your alarms use. It confirms itself. Set the topic as the action for both the In alarm and OK states, so that incidents resolve too. SNS cannot send headers, so the key is part of the address.",
      blocks: [{ label: "Endpoint", text: `${url}?format=cloudwatch&key=${key}` }],
    },
    {
      id: "http",
      name: "Anything else",
      steps: "Send JSON from any tool or script. Alerts with the same dedupKey join the same open incident.",
      blocks: [
        {
          label: "Open an incident",
          text: `curl ${url} \\
  -H 'X-Integration-Key: ${key}' \\
  -H 'Content-Type: application/json' \\
  -d '{"dedupKey": "disk-db1", "summary": "Disk almost full on db1", "severity": "critical"}'`,
        },
        {
          label: "Resolve it",
          text: `curl ${url} \\
  -H 'X-Integration-Key: ${key}' \\
  -H 'Content-Type: application/json' \\
  -d '{"dedupKey": "disk-db1", "action": "resolve"}'`,
        },
      ],
    },
  ];
}
