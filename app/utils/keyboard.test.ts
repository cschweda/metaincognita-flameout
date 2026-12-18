import { describe, it, expect, vi } from 'vitest'
import { isEditableTarget, isKeyboardFocusedControl } from './keyboard'

describe('isEditableTarget', () => {
  it('is true for every element the user can type in', () => {
    expect(isEditableTarget(document.createElement('input'))).toBe(true)
    expect(isEditableTarget(document.createElement('textarea'))).toBe(true)
    expect(isEditableTarget(document.createElement('select'))).toBe(true)

    const editable = document.createElement('div')
    editable.contentEditable = 'true'
    expect(isEditableTarget(editable)).toBe(true)
  })

  it('is false for non-editable elements and missing targets', () => {
    expect(isEditableTarget(document.createElement('div'))).toBe(false)
    expect(isEditableTarget(document.createElement('button'))).toBe(false)
    expect(isEditableTarget(document.createElement('canvas'))).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })
})

describe('isKeyboardFocusedControl', () => {
  it('is false for anything that is not a button or link', () => {
    expect(isKeyboardFocusedControl(document.createElement('div'))).toBe(false)
    expect(isKeyboardFocusedControl(document.body)).toBe(false)
    expect(isKeyboardFocusedControl(null)).toBe(false)
  })

  it('follows :focus-visible on buttons and links', () => {
    for (const tag of ['button', 'a']) {
      const control = document.createElement(tag)
      vi.spyOn(control, 'matches').mockReturnValue(true)
      expect(isKeyboardFocusedControl(control)).toBe(true)
      vi.spyOn(control, 'matches').mockReturnValue(false) // focus left behind by a mouse click
      expect(isKeyboardFocusedControl(control)).toBe(false)
    }
  })

  it('treats an unsupported selector as mouse focus', () => {
    const button = document.createElement('button')
    vi.spyOn(button, 'matches').mockImplementation(() => {
      throw new Error('unsupported selector')
    })
    expect(isKeyboardFocusedControl(button)).toBe(false)
  })
})
