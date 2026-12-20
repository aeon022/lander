Die Website holt ihre Inhalte aus Lander unter `{{server}}/api/public/<sammlung>`.

- Liest sie die Inhalte im Browser, ist nach dem Veröffentlichen nichts weiter zu tun.
- Wird sie vorab gebaut, muss sie nach dem Veröffentlichen neu gebaut werden. Dafür lässt sich unter **Einrichtung** ein Webhook eintragen.

Damit eine Website im Browser lesen darf, steht ihre Adresse in `public_origins` in der Datei `lander.config.php`.
