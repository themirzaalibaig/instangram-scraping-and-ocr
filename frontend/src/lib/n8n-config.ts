import type { Post } from "@/types"
import { ENV } from "@/config/env-config"

export const buildN8nHttpRequestConfig = (post: Post, username: string) => {
  const screenshotUrl = post.screenshot_path
    ? `${ENV.IMAGE_BASE_URL}${post.screenshot_path}`
    : ""

  return {
    meta: {
      title: "Mirza Instagram Scraper — n8n HTTP Request Node",
      description:
        "Paste this into an n8n HTTP Request node to forward scraped post data to your workflow webhook.",
      steps: [
        "1. Add an **HTTP Request** node after your trigger.",
        "2. Set Method to **POST** and URL to your webhook (e.g. https://your-n8n.com/webhook/ig-post).",
        "3. Enable **Send Body** → **JSON**.",
        "4. Paste the `body` object below into the JSON body field.",
        "5. Map fields in downstream nodes: `caption`, `ocr_text`, `screenshot_url`, `shortcode`.",
        "6. For OCR-only automations, use `ocr_text` as the primary text source.",
        "7. For image workflows, fetch `screenshot_url` with a second HTTP Request node.",
      ],
    },
    node: {
      parameters: {
        method: "POST",
        url: "https://your-n8n-instance.com/webhook/instagram-post",
        authentication: "none",
        sendBody: true,
        specifyBody: "json",
        jsonBody: JSON.stringify(
          {
            source: "mirza-instagram-scraper",
            username,
            shortcode: post.shortcode,
            type: post.type,
            url: post.url,
            caption: post.caption ?? "",
            ocr_text: post.ocr_text ?? "",
            screenshot_path: post.screenshot_path ?? "",
            screenshot_url: screenshotUrl,
            image_url: post.image_url ?? "",
            scraped_at: post.scraped_at ?? "",
          },
          null,
          2
        ),
        options: {},
      },
      id: `mirza-ig-${post.shortcode}`,
      name: `IG ${post.type} — ${post.shortcode}`,
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [250, 300],
    },
    body: {
      source: "mirza-instagram-scraper",
      username,
      shortcode: post.shortcode,
      type: post.type,
      url: post.url,
      caption: post.caption ?? "",
      ocr_text: post.ocr_text ?? "",
      screenshot_path: post.screenshot_path ?? "",
      screenshot_url: screenshotUrl,
      image_url: post.image_url ?? "",
      scraped_at: post.scraped_at ?? "",
    },
  }
}
