use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize)]
pub struct AlertEvent {
    pub event_type: String,
    pub severity: String,
    pub resource_type: String,
    pub resource_id: Uuid,
    pub category: String,
    pub occurred_at: DateTime<Utc>,
}

/// Strictly builds a sanitized webhook payload containing ZERO raw document text,
/// extracted PII, vendor names, or bank account numbers.
pub fn build_sanitized_alert_payload(event: &AlertEvent) -> serde_json::Value {
    serde_json::json!({
        "service": "abifr-backend",
        "event_type": event.event_type,
        "severity": event.severity,
        "resource_type": event.resource_type,
        "resource_id": event.resource_id,
        "category": event.category,
        "occurred_at": event.occurred_at,
    })
}

/// Dispatches an optional non-blocking alert webhook when `ALERT_WEBHOOK_URL` is configured.
/// Never panics or fails billing ingestion/reconciliation if the remote webhook is unreachable.
pub fn dispatch_alert_if_configured(webhook_url: Option<String>, event: AlertEvent) {
    let Some(url) = webhook_url.map(|u| u.trim().to_string()).filter(|u| !u.is_empty()) else {
        return;
    };

    let payload = build_sanitized_alert_payload(&event);
    tokio::spawn(async move {
        let Ok(client) = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(5))
            .build()
        else {
            return;
        };
        if let Err(err) = client.post(&url).json(&payload).send().await {
            tracing::warn!(error = %err, event_type = %event.event_type, "Optional alert webhook delivery failed");
        }
    });
}
