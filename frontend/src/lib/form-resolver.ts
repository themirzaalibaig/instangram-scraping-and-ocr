import { zodResolver } from "@hookform/resolvers/zod"
import type { FieldValues, Resolver } from "react-hook-form"

export const zodFormResolver = <T extends FieldValues>(schema: unknown): Resolver<T> => {
  return zodResolver(schema as never) as Resolver<T>
}
