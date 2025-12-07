import { ConnectButton, useCurrentAccount, useSignAndExecuteTransaction, useSuiClientQuery } from "@mysten/dapp-kit";
import { Box, Container, Flex, Heading, Text, Button, Card, Inset, Badge as RadixBadge, Grid, Tabs, Avatar, TextField, Dialog, IconButton } from "@radix-ui/themes";
import { useState, useMemo } from "react";
import { Transaction } from "@mysten/sui/transactions";

// Import your constants
import { PACKAGE_ID, MARKETPLACE_ID } from "./constant";

// --- LOGO IMPORT (BURASI EKLENDİ) ---
// src klasöründe logo.png olduğu varsayılıyor
import logoImg from "./logo.png";

// --- EVENT DATA (ENGLISH) ---
const EVENTS = [
  { id: 1, title: "SUI Hackathon 2025", desc: "Global developer summit.", img: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=2070&auto=format&fit=crop" },
  { id: 2, title: "Istanbul Blockchain Week", desc: "The Web3 world in Istanbul.", img: "https://images.unsplash.com/photo-1636537511494-c3e558e0702b?q=80&w=870&auto=format&fit=crop" },
  { id: 3, title: "GameFi Summit", desc: "Design the future of gaming.", img: "https://images.unsplash.com/photo-1511512578047-dfb367046420?q=80&w=2071&auto=format&fit=crop" },
  { id: 4, title: "NFT Art Gallery", desc: "Digital art exhibition.", img: "https://images.unsplash.com/photo-1561214115-f2f134cc4912?q=80&w=2018&auto=format&fit=crop" },
  { id: 5, title: "DeFi Yield Masterclass", desc: "Financial freedom education.", img: "https://plus.unsplash.com/premium_photo-1733342554594-102b8e2d0623?q=80&w=1131&auto=format&fit=crop" },
  { id: 6, title: "Metaverse Architecture", desc: "Build virtual worlds.", img: "https://images.unsplash.com/photo-1614728263952-84ea256f9679?q=80&w=2000&auto=format&fit=crop" },
];

// Helper to format SUI price correctly (shows decimals, avoids scientific notation)
const formatPrice = (mist: string | number) => {
  const sui = Number(mist) / 1_000_000_000;
  // Shows up to 9 decimal places, removes unnecessary trailing zeros
  return sui.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 9 });
};

function App() {
  const account = useCurrentAccount();
  const { mutate: signAndExecute } = useSignAndExecuteTransaction();

  // State
  const [loadingId, setLoadingId] = useState<string | number | null>(null);
  const [sellPrice, setSellPrice] = useState("");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState({ title: "", message: "", type: "success" });

  const showModal = (title: string, message: string, type: "success" | "error" = "success") => {
    setModalContent({ title, message, type });
    setModalOpen(true);
  };

  // Check Config
  if (!PACKAGE_ID || !MARKETPLACE_ID) {
    return (
      <Container>
        <Heading color="red" align="center" mt="9">Configuration Missing!</Heading>
        <Text align="center">Please run 'npm run deploy' and check constant.ts</Text>
      </Container>
    );
  }

  // --- DATA FETCHING ---

  // 1. Inventory
  const { data: userBadges, refetch: refetchBadges } = useSuiClientQuery(
    "getOwnedObjects",
    {
      owner: account?.address || "",
      filter: { StructType: `${PACKAGE_ID}::badge::Badge` },
      options: { showContent: true, showDisplay: true }
    },
    { enabled: !!account }
  );

  // 2. Marketplace Fields
  const { data: marketFields, refetch: refetchMarket } = useSuiClientQuery(
    "getDynamicFields",
    { parentId: MARKETPLACE_ID },
    { refetchInterval: 5000 }
  );

  // 3. Marketplace Listings
  const { data: marketListings } = useSuiClientQuery(
    "multiGetObjects",
    {
      ids: marketFields?.data.map((item) => item.objectId) || [],
      options: { showContent: true }
    },
    { enabled: !!marketFields?.data.length }
  );

  // 4. Badge Details
  const badgeIdsInMarket = useMemo(() => {
    if (!marketListings) return [];
    return marketListings
      .map((item) => {
        if (item.data?.content?.dataType === 'moveObject') {
          const fields = (item.data.content as any).fields;
          return fields?.badge_id;
        }
        return null;
      })
      .filter((id) => !!id);
  }, [marketListings]);

  const { data: marketBadgesDetails } = useSuiClientQuery(
    "multiGetObjects",
    {
      ids: badgeIdsInMarket,
      options: { showContent: true, showDisplay: true }
    },
    { enabled: badgeIdsInMarket.length > 0 }
  );

  const getBadgeDetails = (badgeId: string) => {
    return marketBadgesDetails?.find(b => b.data?.objectId === badgeId);
  };

  // --- TRANSACTIONS ---

  const mintBadge = (event: any) => {
    if (!account) return;
    setLoadingId(event.id);
    const score = Math.floor(Math.random() * 100) + 1;
    let rarity = score > 90 ? "Legendary" : score > 70 ? "Epic" : score > 40 ? "Rare" : "Common";

    const tx = new Transaction();
    tx.moveCall({
      target: `${PACKAGE_ID}::badge::mint_badge`,
      arguments: [
        tx.pure.string(event.title),
        tx.pure.string(event.desc),
        tx.pure.string(event.img),
        tx.pure.string(rarity),
        tx.pure.u64(score)
      ],
    });
    executeTx(tx, () => { refetchBadges(); showModal("Success", "Badge minted successfully!"); });
  };

  const listBadge = (badgeId: string) => {
    if (!sellPrice) {
      showModal("Error", "Please enter a price.", "error");
      return;
    }
    setLoadingId(badgeId);

    // FIX: Replace comma with dot to handle Turkish keyboard inputs correctly (e.g., 0,001 -> 0.001)
    const formattedPrice = sellPrice.replace(',', '.');
    const priceInMist = BigInt(Math.floor(parseFloat(formattedPrice) * 1_000_000_000));

    const tx = new Transaction();
    tx.moveCall({
      target: `${PACKAGE_ID}::badge::list_badge`,
      arguments: [tx.object(MARKETPLACE_ID), tx.object(badgeId), tx.pure.u64(priceInMist)],
    });
    executeTx(tx, () => { refetchBadges(); refetchMarket(); showModal("Success", "Badge listed on marketplace!"); });
  };

  const delistBadge = (listingId: string, badgeId: string) => {
    if (!account) return;
    setLoadingId(listingId);
    const tx = new Transaction();
    tx.moveCall({
      target: `${PACKAGE_ID}::badge::delist_badge`,
      arguments: [tx.object(MARKETPLACE_ID), tx.pure.address(badgeId)],
    });
    executeTx(tx, () => { refetchBadges(); refetchMarket(); showModal("Success", "Listing removed. Badge returned to collection."); });
  };

  const buyBadge = (listingId: string, price: string, badgeId: string) => {
    if (!account) return;
    setLoadingId(listingId);
    const tx = new Transaction();
    const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(price)]);
    tx.moveCall({
      target: `${PACKAGE_ID}::badge::buy_badge`,
      arguments: [tx.object(MARKETPLACE_ID), tx.pure.address(badgeId), coin],
    });
    executeTx(tx, () => { refetchBadges(); refetchMarket(); showModal("Success", "Purchase successful! Check your collection."); });
  };

  const executeTx = (tx: Transaction, onSuccess: () => void) => {
    signAndExecute({ transaction: tx }, {
      onSuccess: () => { onSuccess(); setLoadingId(null); },
      onError: (err) => {
        console.error(err);
        showModal("Transaction Failed", err.message || "Unknown error occurred", "error");
        setLoadingId(null);
      }
    });
  };

  // --- RENDER ---
  return (
    <Box style={{ background: "linear-gradient(to bottom, #0f2027, #203a43, #2c5364)", minHeight: "100vh" }}>

      {/* --- CUSTOM NOTIFICATION MODAL --- */}
      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Content style={{ maxWidth: 450, background: "#1a1a2e", border: "1px solid #333" }}>
          <Dialog.Title size="5" style={{ color: modalContent.type === "error" ? "#ff6b6b" : "#4caf50" }}>
            {modalContent.type === "error" ? "⚠️ " : "✅ "}
            {modalContent.title}
          </Dialog.Title>
          <Dialog.Description size="2" mb="4" color="gray">
            {modalContent.message}
          </Dialog.Description>
          <Flex justify="end">
            <Dialog.Close>
              <Button variant="soft" color={modalContent.type === "error" ? "red" : "green"}>OK</Button>
            </Dialog.Close>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>

      <Container size="4" p="4">

        {/* --- HEADER --- */}
        <Tabs.Root defaultValue="events">

          <Flex
            justify="between"
            align="center"
            py="3"
            mb="5"
            style={{
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              background: "rgba(0,0,0,0.2)",
              padding: "15px 20px",
              borderRadius: "16px"
            }}
          >
            <Flex align="center" gap="3">
              {/* --- LOGO KISMI (Burayı Güncelledik) --- */}
              <img
                src={logoImg}
                alt="TrusTicket Logo"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "2px solid rgba(255,255,255,0.2)"
                }}
              />
              <Heading size="5" style={{ color: "white", letterSpacing: "1px" }}>TrusTicket</Heading>
            </Flex>

            <Tabs.List size="2" style={{ background: "transparent" }}>
              <Tabs.Trigger value="events" style={{ cursor: "pointer" }}>Events</Tabs.Trigger>
              <Tabs.Trigger value="inventory" style={{ cursor: "pointer" }}>Collection</Tabs.Trigger>
              <Tabs.Trigger value="market" style={{ cursor: "pointer" }}>Marketplace</Tabs.Trigger>
            </Tabs.List>

            <ConnectButton />
          </Flex>

          {/* --- TAB 1: EVENTS --- */}
          <Tabs.Content value="events">
            <Grid columns={{ initial: '1', sm: '2', md: '3' }} gap="5">
              {EVENTS.map((evt) => (
                <Card key={evt.id} size="2" style={{ transition: "transform 0.2s" }}>
                  <Inset clip="padding-box" side="top" pb="current">
                    <img src={evt.img} style={{ display: "block", objectFit: "cover", width: "100%", height: 160 }} />
                  </Inset>
                  <Heading size="3" mt="2">{evt.title}</Heading>
                  <Text size="2" color="gray">{evt.desc}</Text>
                  <Button mt="3" onClick={() => mintBadge(evt)} disabled={loadingId === evt.id} style={{ width: "100%", cursor: "pointer", background: "var(--accent-9)" }}>
                    {loadingId === evt.id ? "Minting..." : "Mint Badge"}
                  </Button>
                </Card>
              ))}
            </Grid>
          </Tabs.Content>

          {/* --- TAB 2: COLLECTION --- */}
          <Tabs.Content value="inventory">
            {!account ? (
              <Flex justify="center" p="5"><Text>Please connect your wallet.</Text></Flex>
            ) : userBadges?.data.length === 0 ? (
              <Flex justify="center" p="5"><Text>No badges found. Mint one from Events!</Text></Flex>
            ) : (
              <Grid columns={{ initial: '1', sm: '2', md: '3' }} gap="4">
                {userBadges?.data.map((obj: any) => {
                  const data = obj.data?.display?.data || (obj.data?.content?.dataType === 'moveObject' ? (obj.data.content as any).fields : null);
                  return (
                    <Card key={obj.data?.objectId} style={{ borderColor: "gold" }}>
                      <Flex gap="3" align="center">
                        <Avatar size="4" src={data?.image_url} fallback={data?.name?.charAt(0)} />
                        <Box>
                          <Heading size="3">{data?.name}</Heading>
                          <RadixBadge color="orange">{data?.rarity}</RadixBadge>
                        </Box>
                      </Flex>
                      <Box mt="3">
                        <Flex gap="2">
                          <TextField.Root placeholder="Price (e.g. 0.001)" onChange={(e) => setSellPrice(e.target.value)} />
                          <Button onClick={() => listBadge(obj.data?.objectId)} disabled={loadingId === obj.data?.objectId} color="green" style={{ cursor: "pointer" }}>
                            {loadingId === obj.data?.objectId ? "..." : "Sell"}
                          </Button>
                        </Flex>
                      </Box>
                    </Card>
                  );
                })}
              </Grid>
            )}
          </Tabs.Content>

          {/* --- TAB 3: MARKETPLACE --- */}
          <Tabs.Content value="market">
            {marketListings?.length === 0 ? (
              <Flex justify="center" p="5"><Text>No items in the marketplace.</Text></Flex>
            ) : (
              <Grid columns={{ initial: '1', sm: '2', md: '3' }} gap="4">
                {marketListings?.map((item: any) => {
                  const listing = item.data?.content?.dataType === 'moveObject' ? (item.data.content as any).fields : null;
                  if (!listing) return null;

                  // Format price properly for display (handles 0.0001 etc.)
                  const displayPrice = formatPrice(listing.price);

                  const isMyListing = account && listing.seller === account.address;
                  const badgeObj = getBadgeDetails(listing.badge_id);
                  const badgeData = badgeObj?.data?.display?.data || (badgeObj?.data?.content?.dataType === 'moveObject' ? (badgeObj.data.content as any).fields : null);

                  return (
                    <Card key={item.data?.objectId} style={{ background: "#222", border: isMyListing ? "1px solid #e57373" : "1px solid #444" }}>
                      <Inset clip="padding-box" side="top" pb="current">
                        {badgeData?.image_url ? (
                          <img src={badgeData.image_url} style={{ display: "block", objectFit: "cover", width: "100%", height: 140, opacity: 0.8 }} />
                        ) : (
                          <Box style={{ height: 140, background: "#333", display: "flex", alignItems: "center", justifyContent: "center" }}><Text>Loading...</Text></Box>
                        )}
                      </Inset>

                      <Flex direction="column" gap="2" p="2">
                        <Flex justify="between" align="center">
                          <Heading size="3">{badgeData?.name || "Unknown Badge"}</Heading>
                          <RadixBadge color="purple">{badgeData?.rarity || "?"}</RadixBadge>
                        </Flex>

                        <Text size="1" color="gray">Seller: {listing.seller.slice(0, 6)}...</Text>

                        {/* --- SMALLER & CORRECTED PRICE --- */}
                        <Text weight="bold" style={{ color: "#4caf50", fontSize: "0.9em" }}>
                          {displayPrice} SUI
                        </Text>

                        {isMyListing ? (
                          <Button
                            size="1"
                            color="red"
                            variant="outline"
                            onClick={() => delistBadge(item.data?.objectId, listing.badge_id)}
                            disabled={loadingId === item.data?.objectId}
                            style={{ cursor: "pointer", marginTop: "10px" }}
                          >
                            {loadingId === item.data?.objectId ? "..." : "Remove Listing"}
                          </Button>
                        ) : (
                          <Button
                            size="2"
                            onClick={() => buyBadge(item.data?.objectId, listing.price, listing.badge_id)}
                            disabled={loadingId === item.data?.objectId}
                            style={{ cursor: "pointer", background: "gold", color: "black", marginTop: "5px" }}
                          >
                            {loadingId === item.data?.objectId ? "..." : "Buy Now"}
                          </Button>
                        )}
                      </Flex>
                    </Card>
                  )
                })}
              </Grid>
            )}
          </Tabs.Content>

        </Tabs.Root>
      </Container>
    </Box>
  );
}

export default App;