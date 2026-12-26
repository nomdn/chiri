import { visit } from 'unist-util-visit'

/**
 * remark-directive treats the ":10" in a time like "15:10" as a textDirective
 * whose name is purely numeric, and remark-rehype then renders it as an empty
 * <div></div>. Restore such numeric text directives back to literal text so
 * HH:MM timestamps survive the markdown pipeline.
 *
 * Must run after remarkDirective.
 */
export default function remarkRestoreTimeDirective() {
  return (tree) => {
    visit(tree, 'textDirective', (node, index, parent) => {
      if (!/^\d+$/.test(node.name || '') || index === undefined || !parent) return

      const literal = { type: 'text', value: `:${node.name}` }
      const prev = parent.children[index - 1]
      if (prev && prev.type === 'text') {
        // Merge into the preceding text node so "15" + ":10" becomes "15:10"
        prev.value += literal.value
        parent.children.splice(index, 1)
        return index - 1
      }

      parent.children[index] = literal
    })
  }
}
