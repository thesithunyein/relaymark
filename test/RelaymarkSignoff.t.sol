// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {RelaymarkSignoff} from "../contracts/RelaymarkSignoff.sol";

interface Vm {
    function prank(address sender) external;
    function expectRevert(bytes4 selector) external;
    function expectRevert(bytes calldata revertData) external;
    function warp(uint256 timestamp) external;
}

contract SignoffAgentId {
    mapping(address => uint256) public balanceOf;
    function set(address account, uint256 balance) external { balanceOf[account] = balance; }
}

contract RelaymarkSignoffTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    SignoffAgentId registry;
    RelaymarkSignoff signoff;

    address author = address(0xA11CE);
    address alice = address(0xB0B);
    address carol = address(0xCA7);
    address outsider = address(0xBAD);
    bytes32 digest = keccak256("Release notes v1.2.0");

    function setUp() public {
        registry = new SignoffAgentId();
        registry.set(author, 1);
        registry.set(alice, 1);
        registry.set(carol, 1);
        signoff = new RelaymarkSignoff(address(registry));
    }

    function open() internal returns (uint256 id) {
        vm.prank(author);
        id = signoff.open(digest);
    }

    function testConstructorRejectsNonContractRegistry() public {
        vm.expectRevert(RelaymarkSignoff.InvalidRegistry.selector);
        new RelaymarkSignoff(address(0x1234));
    }

    function testOpenRecordsSignoff() public {
        uint256 id = open();
        require(id == 1, "id");
        require(signoff.totalSignoffs() == 1, "total");
        RelaymarkSignoff.Signoff memory s = signoff.getSignoff(id);
        require(s.author == author, "author");
        require(s.digest == digest, "digest");
        require(s.signatures == 0, "signatures");
        require(!s.closed, "closed");
        require(signoff.authorCount(author) == 1, "authorCount");
    }

    function testOpenRequiresAgentIdAndDigest() public {
        vm.expectRevert(abi.encodeWithSelector(RelaymarkSignoff.AgentIdRequired.selector, outsider));
        vm.prank(outsider);
        signoff.open(digest);

        vm.expectRevert(RelaymarkSignoff.InvalidRequest.selector);
        vm.prank(author);
        signoff.open(bytes32(0));
    }

    function testManyHoldersCanCosign() public {
        uint256 id = open();
        vm.prank(alice);
        signoff.cosign(id);
        vm.prank(carol);
        signoff.cosign(id);

        require(signoff.getSignoff(id).signatures == 2, "signatures");
        require(signoff.signedTime(id, alice) != 0, "alice signed");
        require(signoff.signedTime(id, carol) != 0, "carol signed");
        (address[] memory signers, uint256 next) = signoff.signerPage(id, signoff.signerCount(id));
        require(signers.length == 2 && next == 0, "page");
        require(signers[0] == carol && signers[1] == alice, "newest first");
    }

    function testCosignRequiresAgentId() public {
        uint256 id = open();
        vm.expectRevert(abi.encodeWithSelector(RelaymarkSignoff.AgentIdRequired.selector, outsider));
        vm.prank(outsider);
        signoff.cosign(id);
    }

    function testCannotCosignTwice() public {
        uint256 id = open();
        vm.prank(alice);
        signoff.cosign(id);
        vm.expectRevert(RelaymarkSignoff.AlreadySigned.selector);
        vm.prank(alice);
        signoff.cosign(id);
    }

    function testAuthorCannotCosign() public {
        uint256 id = open();
        vm.expectRevert(RelaymarkSignoff.InvalidRequest.selector);
        vm.prank(author);
        signoff.cosign(id);
    }

    function testUnknownSignoffReverts() public {
        vm.expectRevert(RelaymarkSignoff.UnknownSignoff.selector);
        vm.prank(alice);
        signoff.cosign(42);
    }

    function testWithdrawSignature() public {
        uint256 id = open();
        vm.prank(alice);
        signoff.cosign(id);
        vm.prank(alice);
        signoff.withdrawSignature(id);
        require(signoff.getSignoff(id).signatures == 0, "signatures");
        require(signoff.signedTime(id, alice) == 0, "cleared");

        vm.expectRevert(RelaymarkSignoff.NotSigned.selector);
        vm.prank(alice);
        signoff.withdrawSignature(id);
    }

    function testOnlyAuthorCanClose() public {
        uint256 id = open();
        vm.expectRevert(RelaymarkSignoff.NotAuthor.selector);
        vm.prank(alice);
        signoff.close(id);
    }

    function testClosedSignoffIsFinal() public {
        uint256 id = open();
        vm.prank(alice);
        signoff.cosign(id);
        vm.warp(1_000_000);
        vm.prank(author);
        signoff.close(id);

        RelaymarkSignoff.Signoff memory s = signoff.getSignoff(id);
        require(s.closed && s.closedAt == 1_000_000, "closed");

        vm.expectRevert(RelaymarkSignoff.SignoffClosed.selector);
        vm.prank(carol);
        signoff.cosign(id);

        vm.expectRevert(RelaymarkSignoff.SignoffClosed.selector);
        vm.prank(alice);
        signoff.withdrawSignature(id);

        vm.expectRevert(RelaymarkSignoff.SignoffClosed.selector);
        vm.prank(author);
        signoff.close(id);
    }

    function testLosingAgentIdBlocksNewSignatures() public {
        uint256 id = open();
        registry.set(carol, 0);
        vm.expectRevert(abi.encodeWithSelector(RelaymarkSignoff.AgentIdRequired.selector, carol));
        vm.prank(carol);
        signoff.cosign(id);
    }
}
