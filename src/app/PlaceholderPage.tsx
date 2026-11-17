import { Construction } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../shared/ui/Button'
import { EmptyState } from '../shared/ui/EmptyState'
import { NAV_ITEMS } from './nav'

/** R-33: mục ngoài phạm vi và route lạ. */
export function PlaceholderPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const key = params.get('muc') ?? ''
  const name = NAV_ITEMS.find((n) => n.key === key)?.label ?? key

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto">
      <EmptyState
        icon={<Construction size={40} />}
        title="Chưa có trong bản demo"
        description={name ? `Mục "${name}" nằm ngoài phạm vi bản demo này.` : 'Mục này nằm ngoài phạm vi bản demo này.'}
        action={<Button variant="primary" onClick={() => navigate('/giao-viec')}>Về Quản lý công việc</Button>}
      />
    </div>
  )
}
