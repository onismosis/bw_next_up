import { useEffect } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { LINK_TYPES } from '@/constants'
import { SongSchema, type SongFormValues } from '../schemas'
import type { SongWithLinks } from '../api'
import { getLinkInfo } from '../link-info'

const METADATA_DEBOUNCE_MS = 300

interface Props {
  existing?: SongWithLinks
  onSubmit: (data: SongFormValues) => void
  isPending: boolean
  onClose: () => void
}

export function SongForm({ existing, onSubmit, isPending, onClose }: Props) {
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<SongFormValues>({
    resolver: zodResolver(SongSchema),
    defaultValues: {
      title: existing?.title ?? '',
      artist: existing?.artist ?? '',
      lyrics: existing?.lyrics ?? '',
      links: existing?.song_links.map((l) => ({ type: l.type, url: l.url })) ?? [
        { type: 'YouTube', url: '' },
      ],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'links' })

  const watchedLinks = useWatch({ control, name: 'links' })
  const urlsKey = watchedLinks.map((link) => link.url).join('\n')

  useEffect(() => {
    if (!urlsKey) return

    const controller = new AbortController()
    const timer = setTimeout(() => {
      void (async () => {
        const urls = getValues('links')
          .map((link) => link.url)
          .filter((url) => url !== '')

        const results = await Promise.all(
          urls.map((url) => getLinkInfo(url, controller.signal).catch(() => null)),
        )

        const title = results.find((info) => info?.title)?.title
        const author = results.find((info) => info?.author)?.author

        if (title && !getValues('title')) setValue('title', title)
        if (author && !getValues('artist')) setValue('artist', author)
      })()
    }, METADATA_DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [urlsKey, getValues, setValue])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const submit = (data: SongFormValues) => {
    onSubmit({ ...data, links: data.links.filter((link) => link.url.trim() !== '') })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white p-4 sm:p-6 shadow-xl"
      >
        <h2 className="mb-4 text-lg font-semibold text-warm-green-950">
          {existing ? 'Edit Song' : 'Add Song'}
        </h2>

        <form onSubmit={(e) => void handleSubmit(submit)(e)} className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-warm-green-800">Links</label>
              <button
                type="button"
                onClick={() => {
                  append({ type: 'YouTube', url: '' })
                }}
                className="min-h-11 text-sm text-warm-green-600 hover:text-warm-green-800"
              >
                + Add Link
              </button>
            </div>
            <div className="space-y-2">
              {fields.map((field, index) => {
                // eslint bars numbers in template literals; RHF wants the numeric path type.
                const typePath = `links.${String(index)}.type` as `links.${number}.type`
                const urlPath = `links.${String(index)}.url` as `links.${number}.url`
                return (
                  <div key={field.id} className="flex flex-wrap gap-2 sm:flex-nowrap">
                    <input
                      type="url"
                      {...register(urlPath)}
                      placeholder="https://..."
                      className="min-h-11 min-w-0 basis-full rounded-lg border border-warm-green-950/15 px-3 text-base sm:flex-1"
                    />
                    <select
                      {...register(typePath)}
                      className="min-h-11 rounded-lg border border-warm-green-950/15 px-2 text-base"
                    >
                      {LINK_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        remove(index)
                      }}
                      aria-label="Remove link"
                      className="size-11 shrink-0 rounded-lg text-lg text-burgundy-900 hover:bg-burgundy-900/10"
                    >
                      ✕
                    </button>
                  </div>
                )
              })}
            </div>
            {errors.links && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.links.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="song-title"
              className="mb-1 block text-sm font-medium text-warm-green-800"
            >
              Title *
            </label>
            <input
              id="song-title"
              type="text"
              {...register('title')}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="song-artist"
              className="mb-1 block text-sm font-medium text-warm-green-800"
            >
              Artist
            </label>
            <input
              id="song-artist"
              type="text"
              {...register('artist')}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base"
            />
          </div>

          <div>
            <label
              htmlFor="song-lyrics"
              className="mb-1 block text-sm font-medium text-warm-green-800"
            >
              Lyrics
            </label>
            <textarea
              id="song-lyrics"
              {...register('lyrics')}
              rows={6}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base font-mono"
            />
            {errors.lyrics && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.lyrics.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm text-warm-green-800 hover:bg-warm-green-cream"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
