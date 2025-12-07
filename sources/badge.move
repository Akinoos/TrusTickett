module event_badge::badge {
    use std::string::{String};
    use sui::package;
    use sui::display;
    use sui::coin::{Self, Coin};
    use sui::sui::SUI;
    use sui::dynamic_object_field as dof;

    public struct Badge has key, store {
        id: UID,
        name: String, description: String, image_url: String, rarity: String, value: u64,
    }

    public struct Marketplace has key { id: UID }

    // DÜZELTME 1: Listing yapısına 'badge_id' ekledik.
    // Artık frontend hangi rozetin satıldığını bu ID'den okuyabilecek.
    public struct Listing has key, store { 
        id: UID, 
        seller: address, 
        price: u64,
        badge_id: ID 
    }
    
    public struct BADGE has drop {}

    fun init(otw: BADGE, ctx: &mut TxContext) {
        let keys = vector[b"name".to_string(), b"description".to_string(), b"image_url".to_string(), b"rarity".to_string(), b"value".to_string()];
        let values = vector[b"{name}".to_string(), b"{description}".to_string(), b"{image_url}".to_string(), b"{rarity}".to_string(), b"{value}".to_string()];
        let publisher = package::claim(otw, ctx);
        let mut display = display::new_with_fields<Badge>(&publisher, keys, values, ctx);
        display::update_version(&mut display);

        let marketplace = Marketplace { id: object::new(ctx) };
        transfer::share_object(marketplace);

        transfer::public_transfer(publisher, ctx.sender());
        transfer::public_transfer(display, ctx.sender());
    }

    public entry fun mint_badge(name: String, description: String, url: String, rarity: String, value: u64, ctx: &mut TxContext) {
        let badge = Badge { id: object::new(ctx), name, description, image_url: url, rarity, value };
        transfer::public_transfer(badge, ctx.sender());
    }

    public entry fun list_badge(marketplace: &mut Marketplace, badge: Badge, price: u64, ctx: &mut TxContext) {
        let item_id = object::id(&badge);
        
        // DÜZELTME 2: Listing oluştururken badge_id'yi de kaydediyoruz.
        let mut listing = Listing { 
            id: object::new(ctx), 
            seller: ctx.sender(), 
            price,
            badge_id: item_id // <-- Rozet ID'si buraya eklendi
        };

        dof::add(&mut listing.id, true, badge);
        dof::add(&mut marketplace.id, item_id, listing);
    }

    public entry fun delist_badge(marketplace: &mut Marketplace, item_id: ID, ctx: &mut TxContext) {
        let mut listing = dof::remove<ID, Listing>(&mut marketplace.id, item_id);
        
        assert!(listing.seller == ctx.sender(), 0);

        let badge = dof::remove<bool, Badge>(&mut listing.id, true);
        transfer::public_transfer(badge, ctx.sender());

        // DÜZELTME 3: Listing'i yok ederken badge_id alanını da siliyoruz.
        let Listing { id, seller: _, price: _, badge_id: _ } = listing;
        object::delete(id);
    }

    public entry fun buy_badge(marketplace: &mut Marketplace, item_id: ID, payment: Coin<SUI>, ctx: &mut TxContext) {
        let mut listing = dof::remove<ID, Listing>(&mut marketplace.id, item_id);
        
        assert!(coin::value(&payment) >= listing.price, 0);

        let badge = dof::remove<bool, Badge>(&mut listing.id, true);
        transfer::public_transfer(payment, listing.seller);
        transfer::public_transfer(badge, ctx.sender());

        // DÜZELTME 4: Listing'i yok ederken badge_id alanını da siliyoruz.
        let Listing { id, seller: _, price: _, badge_id: _ } = listing;
        object::delete(id);
    }
}