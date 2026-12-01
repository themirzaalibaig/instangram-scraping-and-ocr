export type N8nGuideSection = {
  id: string
  title: string
  steps: string[]
}

export type N8nFieldReference = {
  field: string
  type: string
  description: string
}

export type N8nApiEndpoint = {
  method: string
  path: string
  description: string
}

export type N8nGuide = {
  title: string
  description: string
  webhook_path: string
  sections: N8nGuideSection[]
  field_reference: N8nFieldReference[]
  api_endpoints: N8nApiEndpoint[]
}

export type N8nPostConfig = {
  node: Record<string, unknown>
  body: Record<string, unknown>
  webhook_example: {
    method: string
    url: string
    body: Record<string, unknown>
  }
}
