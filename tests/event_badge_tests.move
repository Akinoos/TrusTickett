#[test_only]
module event_badge::event_badge_tests;

use sui::test_scenario::{Self};
use event_badge::badge::{Self, Badge};

const ADMIN: address = @0xA;
const USER: address = @0xB;

#[test]
fun test_mint_badge() {
    let mut scenario = test_scenario::begin(ADMIN);
    {
        let ctx = test_scenario::ctx(&mut scenario);
        badge::mint_badge(
            b"Test Badge".to_string(),
            b"A test badge".to_string(),
            b"https://example.com/image.png".to_string(),
            b"Common".to_string(),
            100,
            ctx
        );
    };

    test_scenario::next_tx(&mut scenario, ADMIN);
    {
        let badge = test_scenario::take_from_sender<Badge>(&scenario);
        assert!(badge.name() == b"Test Badge".to_string(), 0);
        assert!(badge.description() == b"A test badge".to_string(), 0);
        assert!(badge.image_url() == b"https://example.com/image.png".to_string(), 0);
        assert!(badge.rarity() == b"Common".to_string(), 0);
        assert!(badge.value() == 100, 0);
        test_scenario::return_to_sender(&scenario, badge);
    };

    test_scenario::end(scenario);
}

#[test]
fun test_transfer_badge() {
    let mut scenario = test_scenario::begin(ADMIN);
    {
        let ctx = test_scenario::ctx(&mut scenario);
        badge::mint_badge(
            b"Transfer Badge".to_string(),
            b"Badge to transfer".to_string(),
            b"https://example.com/transfer.png".to_string(),
            b"Rare".to_string(),
            200,
            ctx
        );
    };

    test_scenario::next_tx(&mut scenario, ADMIN);
    {
        let badge = test_scenario::take_from_sender<Badge>(&scenario);
        let ctx = test_scenario::ctx(&mut scenario);
        badge::transfer_badge(badge, USER, ctx);
    };

    test_scenario::next_tx(&mut scenario, USER);
    {
        let badge = test_scenario::take_from_sender<Badge>(&scenario);
        assert!(badge.name() == b"Transfer Badge".to_string(), 0);
        test_scenario::return_to_sender(&scenario, badge);
    };

    test_scenario::end(scenario);
}

