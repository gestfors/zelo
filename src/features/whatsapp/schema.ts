import { z } from 'zod'
import { WHATSAPP_TEMPLATE_VARIABLES } from './model'

const allowedVariables = new Set<string>(WHATSAPP_TEMPLATE_VARIABLES)

export const whatsAppTemplateSchema = z
  .string()
  .trim()
  .min(1, 'Informe o texto da mensagem.')
  .superRefine((template, context) => {
    for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
      const variable = match[1]
      if (!allowedVariables.has(variable)) {
        context.addIssue({
          code: 'custom',
          message: `A variável {${variable}} não é permitida.`,
        })
      }
    }

    const textOutsideVariables = template.replace(/\{[^{}]*\}/g, '')
    if (/[{}]/.test(textOutsideVariables)) {
      context.addIssue({
        code: 'custom',
        message: 'Revise as chaves da mensagem e use variáveis entre chaves.',
      })
    }
  })

export const whatsAppTemplateFormSchema = z.object({
  template_whatsapp: whatsAppTemplateSchema,
})

export type WhatsAppTemplateFormInput = z.input<
  typeof whatsAppTemplateFormSchema
>
export type WhatsAppTemplateFormValues = z.output<
  typeof whatsAppTemplateFormSchema
>
