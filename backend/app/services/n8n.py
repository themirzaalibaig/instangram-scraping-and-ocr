import json

N8N_GUIDE = {
    "title": "Mirza → n8n Integration",
    "description": "Connect Mirza Instagram Scraper to n8n workflows for automated post processing.",
    "webhook_path": "/webhook/mirza-instagram",
    "sections": [
        {
            "id": "prerequisites",
            "title": "Prerequisites",
            "steps": [
                "Mirza backend running on port 8000",
                "n8n instance (self-hosted or cloud)",
                "Kimi WebBridge connected with Instagram login",
            ],
        },
        {
            "id": "webhook",
            "title": "1. Create Webhook Trigger",
            "steps": [
                "In n8n, create a new workflow",
                "Add a **Webhook** node as the trigger",
                "Set HTTP Method to **POST**",
                "Set Path to `mirza-instagram` (or your custom path)",
                "Copy the Production URL — you'll use this in Mirza HTTP nodes",
            ],
        },
        {
            "id": "poll-api",
            "title": "2. Poll Mirza API (Schedule Trigger)",
            "steps": [
                "Add a **Schedule Trigger** (e.g. every 30 minutes)",
                "Add **HTTP Request** → GET `http://localhost:8000/api/posts?limit=10`",
                "Add **Split In Batches** to process each post",
                "Filter posts where `screenshot_status === 'completed'`",
            ],
        },
        {
            "id": "forward",
            "title": "3. Forward Post Data",
            "steps": [
                "Add **HTTP Request** node after the split",
                "Method: POST, URL: your n8n webhook URL",
                "Body: JSON with fields `username`, `shortcode`, `caption`, `ocr_text`, `screenshot_url`",
                "Use `{{ $json.ocr_text }}` in downstream AI/OpenAI nodes",
            ],
        },
        {
            "id": "ocr-ai",
            "title": "4. OCR → AI Processing",
            "steps": [
                "Connect an **OpenAI** or **AI Agent** node after the webhook",
                "Prompt: `Analyze this Instagram post OCR text: {{ $json.ocr_text }}`",
                "Include `caption` as additional context",
                "Store results in Notion, Google Sheets, or Slack",
            ],
        },
        {
            "id": "image-fetch",
            "title": "5. Fetch Screenshot Image",
            "steps": [
                "Add **HTTP Request** with Method GET",
                "URL: `{{ $json.screenshot_url }}`",
                "Response Format: File",
                "Pass to image analysis or storage nodes",
            ],
        },
    ],
    "field_reference": [
        {"field": "username", "type": "string", "description": "Instagram handle"},
        {"field": "shortcode", "type": "string", "description": "Post/reel ID"},
        {"field": "type", "type": "string", "description": "`post` or `reel`"},
        {"field": "url", "type": "string", "description": "Instagram post URL"},
        {"field": "caption", "type": "string", "description": "Original alt/caption text"},
        {"field": "ocr_text", "type": "string", "description": "Text extracted from screenshot"},
        {"field": "screenshot_url", "type": "string", "description": "Mirza-hosted screenshot URL"},
        {"field": "image_url", "type": "string", "description": "Instagram CDN thumbnail URL"},
        {"field": "scraped_at", "type": "string", "description": "ISO timestamp"},
    ],
    "api_endpoints": [
        {"method": "GET", "path": "/api/n8n/guide", "description": "This setup guide"},
        {"method": "GET", "path": "/api/n8n/workflow", "description": "Importable n8n workflow JSON"},
        {"method": "GET", "path": "/api/n8n/config/{shortcode}", "description": "Per-post HTTP node config"},
        {"method": "GET", "path": "/api/posts", "description": "List scraped posts"},
        {"method": "POST", "path": "/api/brand/daily-run", "description": "Daily brand pipeline (refill + Flow + n8n)"},
        {"method": "GET", "path": "/api/brand/posts/ready", "description": "Next brand posts ready for social upload"},
        {"method": "POST", "path": "/api/brand/posts/{id}/claim", "description": "Lock post for n8n upload (dedup)"},
        {"method": "POST", "path": "/api/brand/posts/{id}/uploaded", "description": "Mark post uploaded (never re-upload)"},
    ],
}


def build_post_payload(
    post: dict,
    base_url: str = "http://localhost:8000",
    *,
    ai_job: dict | None = None,
) -> dict:
    screenshot_path = post.get("screenshot_path") or ""
    screenshot_url = f"{base_url}/screenshots/{screenshot_path}" if screenshot_path else ""
    payload = {
        "source": "mirza-instagram-scraper",
        "username": post.get("username", ""),
        "shortcode": post.get("shortcode", ""),
        "type": post.get("type", "post"),
        "url": post.get("url", ""),
        "caption": post.get("caption") or "",
        "ocr_text": post.get("ocr_text") or "",
        "screenshot_path": screenshot_path,
        "screenshot_url": screenshot_url,
        "image_url": post.get("image_url") or "",
        "scraped_at": post.get("scraped_at") or "",
    }
    if ai_job:
        output_urls: list[str] = []
        raw_paths = ai_job.get("output_paths")
        if raw_paths:
            try:
                parsed = json.loads(raw_paths)
                if isinstance(parsed, list):
                    output_urls = [
                        f"{base_url}{p}" if str(p).startswith("/") else f"{base_url}/{p}"
                        for p in parsed
                        if p
                    ]
            except json.JSONDecodeError:
                pass
        payload.update(
            {
                "ai_job_id": ai_job.get("id"),
                "ai_status": ai_job.get("status"),
                "prompt_source": ai_job.get("prompt_source"),
                "ai_prompt_used": ai_job.get("prompt_used") or "",
                "ai_output_urls": output_urls,
                "ai_output_url": output_urls[0] if output_urls else "",
            }
        )
    return payload


def build_http_node_config(post: dict, base_url: str = "http://localhost:8000") -> dict:
    body = build_post_payload(post, base_url)
    return {
        "parameters": {
            "method": "POST",
            "url": "https://your-n8n-instance.com/webhook/mirza-instagram",
            "authentication": "none",
            "sendBody": True,
            "specifyBody": "json",
            "jsonBody": body,
            "options": {},
        },
        "id": f"mirza-ig-{body['shortcode']}",
        "name": f"IG {body['type']} — {body['shortcode']}",
        "type": "n8n-nodes-base.httpRequest",
        "typeVersion": 4.2,
        "position": [250, 300],
    }


def build_workflow_template(base_url: str = "http://localhost:8000") -> dict:
    return {
        "name": "Mirza Instagram Scraper",
        "nodes": [
            {
                "parameters": {"rule": {"interval": [{"field": "minutes", "minutesInterval": 30}]}},
                "id": "schedule-trigger",
                "name": "Every 30 min",
                "type": "n8n-nodes-base.scheduleTrigger",
                "typeVersion": 1.2,
                "position": [0, 0],
            },
            {
                "parameters": {
                    "method": "GET",
                    "url": f"{base_url}/api/posts",
                    "options": {"queryParameters": {"parameters": [{"name": "limit", "value": "20"}]}},
                },
                "id": "fetch-posts",
                "name": "Fetch Mirza Posts",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [220, 0],
            },
            {
                "parameters": {"batchSize": 1, "options": {}},
                "id": "split-posts",
                "name": "Split Posts",
                "type": "n8n-nodes-base.splitInBatches",
                "typeVersion": 3,
                "position": [440, 0],
            },
            {
                "parameters": {
                    "conditions": {
                        "string": [
                            {
                                "value1": "={{ $json.screenshot_status }}",
                                "operation": "equal",
                                "value2": "completed",
                            }
                        ]
                    }
                },
                "id": "filter-completed",
                "name": "Only Completed",
                "type": "n8n-nodes-base.if",
                "typeVersion": 2,
                "position": [660, 0],
            },
            {
                "parameters": {
                    "method": "POST",
                    "url": "https://your-n8n-instance.com/webhook/mirza-processed",
                    "sendBody": True,
                    "specifyBody": "json",
                    "jsonBody": "={{ $json }}",
                },
                "id": "forward-webhook",
                "name": "Forward to Webhook",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [880, 0],
            },
        ],
        "connections": {
            "Every 30 min": {"main": [[{"node": "Fetch Mirza Posts", "type": "main", "index": 0}]]},
            "Fetch Mirza Posts": {"main": [[{"node": "Split Posts", "type": "main", "index": 0}]]},
            "Split Posts": {"main": [[{"node": "Only Completed", "type": "main", "index": 0}]]},
            "Only Completed": {"main": [[{"node": "Forward to Webhook", "type": "main", "index": 0}]]},
        },
        "settings": {"executionOrder": "v1"},
    }


def build_brand_workflow_template(base_url: str = "http://localhost:8000") -> dict:
    return {
        "name": "Mirza Brand Content Pipeline",
        "nodes": [
            {
                "parameters": {"rule": {"interval": [{"field": "cronExpression", "expression": "0 9 * * *"}]}},
                "id": "daily-trigger",
                "name": "Daily 9am UTC",
                "type": "n8n-nodes-base.scheduleTrigger",
                "typeVersion": 1.2,
                "position": [0, 0],
            },
            {
                "parameters": {
                    "method": "POST",
                    "url": f"{base_url}/api/brand/daily-run",
                    "sendBody": True,
                    "specifyBody": "json",
                    "jsonBody": {"generate": True, "dispatch": True},
                },
                "id": "daily-run",
                "name": "Mirza Daily Run",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [240, 0],
            },
            {
                "parameters": {
                    "method": "GET",
                    "url": f"{base_url}/api/brand/posts/ready",
                    "options": {"queryParameters": {"parameters": [{"name": "limit", "value": "1"}]}},
                },
                "id": "fetch-ready",
                "name": "Fetch Ready Post",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [480, 0],
            },
            {
                "parameters": {
                    "method": "POST",
                    "url": f"={base_url}/api/brand/posts/{{{{ $json.post_id }}}}/claim",
                    "sendBody": True,
                    "specifyBody": "json",
                    "jsonBody": {"n8n_execution_id": "={{$execution.id}}"},
                },
                "id": "claim-post",
                "name": "Claim Post",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [720, 0],
            },
            {
                "parameters": {
                    "method": "POST",
                    "url": f"={base_url}/api/brand/posts/{{{{ $json.post_id }}}}/uploaded",
                    "sendBody": True,
                    "specifyBody": "json",
                    "jsonBody": {
                        "platform": "instagram",
                        "platform_post_id": "={{$json.id}}",
                        "n8n_execution_id": "={{$execution.id}}",
                    },
                },
                "id": "mark-uploaded",
                "name": "Mark Uploaded",
                "type": "n8n-nodes-base.httpRequest",
                "typeVersion": 4.2,
                "position": [960, 0],
            },
        ],
        "connections": {
            "Daily 9am UTC": {"main": [[{"node": "Mirza Daily Run", "type": "main", "index": 0}]]},
            "Mirza Daily Run": {"main": [[{"node": "Fetch Ready Post", "type": "main", "index": 0}]]},
            "Fetch Ready Post": {"main": [[{"node": "Claim Post", "type": "main", "index": 0}]]},
            "Claim Post": {"main": [[{"node": "Mark Uploaded", "type": "main", "index": 0}]]},
        },
        "settings": {"executionOrder": "v1"},
    }
