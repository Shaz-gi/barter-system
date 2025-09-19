"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ListingCard } from "@/components/listings/listing-card"
import { BottomNav } from "@/components/ui/bottom-nav"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plus, Search, MapPin, TrendingUp, Loader2 } from "lucide-react"
import { MakeOfferDialog } from "@/components/offers/make-offer-dialog"
import { useToast } from "@/hooks/use-toast"

interface Listing {
  id: string
  type: "item" | "service"
  title: string
  description: string
  category: string
  location_text: string
  barter_request?: string
  photos: string[]
  condition?: string
  user_id?: string        // <-- added seller id
  user_name: string
  user_avatar?: string
  user_rating: number
  rating_count: number
  created_at: string
}

export default function HomePage() {
  const [listings, setListings] = useState<Listing[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [offerTarget, setOfferTarget] = useState<Listing | null>(null)
  const router = useRouter()
  const { toast } = useToast()

  useEffect(() => {
    fetchRecentListings()
  }, [])

  const fetchRecentListings = async () => {
    try {
      setIsLoading(true)
      const response = await fetch("/api/listings?limit=8&sort=recent")

      if (response.ok) {
        const data = await response.json()
        const mapped: Listing[] = (data.listings || []).map((l: any) => ({
          id: String(l.item_id ?? l.id),
          type: l.type,
          title: l.title,
          description: l.description,
          category: l.category,
          location_text: l.location_text || "",
          barter_request: l.barter_request ?? "",
          photos: Array.isArray(l.photos) ? l.photos : [],
          condition: l.condition ?? "",
          user_id: l.user?.id ?? l.user_id ?? l.owner_id ?? undefined, // ← try multiple fields
          user_name: l.user?.username || l.user_name || "Anonymous",
          user_avatar: l.user?.avatar_url || undefined,
          user_rating: l.user?.rating ?? 0,
          rating_count: l.user?.rating_count ?? 0,
          created_at: l.created_at,
        }))
        setListings(mapped)
      } else {
        const errorText = await response.text()
        console.error("[v0] Failed to fetch listings:", response.status, errorText)
        setListings([])
      }
    } catch (error) {
      console.error("[v0] Error fetching listings:", error)
      setListings([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleted = (id: string) => {
    setListings((prev) => prev.filter((l) => l.id !== id))
  }

  const filteredListings = listings.filter(
    (listing) =>
      listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      listing.description.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Called when MakeOfferDialog signals success
  // It creates (or fetches existing) thread and routes to messages/[threadId]
  const handleOfferSuccess = async (listing: Listing) => {
    try {
      // close the dialog
      setOfferTarget(null)

      // Ensure we have the other user's id (seller)
      if (!listing.user_id) {
        toast({
          title: "Can't start chat",
          description: "Listing owner information missing.",
          variant: "destructive",
        })
        return
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null

      const res = await fetch("/api/threads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          listing_id: listing.id,
          other_user_id: listing.user_id,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        console.error("Create thread error:", data)
        toast({
          title: "Error",
          description: data.error || "Failed to create conversation",
          variant: "destructive",
        })
        return
      }

      const threadId = data.thread?.id ?? data.id ?? null
      if (!threadId) {
        toast({
          title: "Error",
          description: "Thread id missing from server response",
          variant: "destructive",
        })
        return
      }

      // Navigate to messages page for this thread
      router.push(`/messages/${threadId}`)
    } catch (err) {
      console.error("handleOfferSuccess error:", err)
      toast({
        title: "Error",
        description: "Could not start conversation.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-serif text-2xl font-bold text-primary">BarterHub</h1>
              <p className="text-sm text-muted-foreground">Discover local barter opportunities</p>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={() => router.push("/post")} size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Post
              </Button>
              <Button variant="outline" onClick={() => router.push("/auth")} size="sm">
                Login
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Quick Search */}
      <div className="container mx-auto px-4 py-6">
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="What are you looking for?"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            onFocus={() => router.push("/discover")}
          />
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-primary/5 rounded-lg p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <span className="font-semibold text-primary">Active</span>
            </div>
            <p className="text-2xl font-bold">{listings.length}</p>
            <p className="text-sm text-muted-foreground">Local listings</p>
          </div>
          <div className="bg-accent/5 rounded-lg p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <MapPin className="h-5 w-5 text-accent" />
              <span className="font-semibold text-accent">Nearby</span>
            </div>
            <p className="text-2xl font-bold">10km</p>
            <p className="text-sm text-muted-foreground">Search radius</p>
          </div>
        </div>

        {/* Recent Listings */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold">Recent Listings</h2>
            <Button variant="ghost" size="sm" onClick={() => router.push("/discover")}>
              View All
            </Button>
          </div>

          {isLoading ? (
            <div className="text-center py-12">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
              <p className="text-muted-foreground">Loading listings...</p>
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="text-center py-12 space-y-4">
              <p className="text-muted-foreground">No recent listings found.</p>
              <Button onClick={() => router.push("/post")}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Listing
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredListings.slice(0, 4).map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  onViewDetails={() => router.push(`/listings/${listing.id}`)}
                  onMakeOffer={() => setOfferTarget(listing)} // open dialog
                  onDeleted={handleDeleted}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Offer Dialog */}
      {offerTarget && (
        <MakeOfferDialog
          isOpen={!!offerTarget}
          onClose={() => setOfferTarget(null)}
          targetListing={{
            item_id: offerTarget.id,
            title: offerTarget.title,
            type: offerTarget.type,
            user_name: offerTarget.user_name,
          }}
          // when MakeOfferDialog signals success, create thread & go to chat
          onSuccess={() => handleOfferSuccess(offerTarget)}
        />
      )}

      <BottomNav />
    </div>
  )
}
