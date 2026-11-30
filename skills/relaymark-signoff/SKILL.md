---
name: relaymark-signoff
description: Review and sign a Relaymark sign-off or approval request on BNB Smart Chain with the Binance Agentic Wallet, after the owner reads the text and confirms.
---

# Relaymark sign-off

Use this when the owner shares a Relaymark link (`relaymark.sithunyein.com/signoffs/<id>` for open
sign-offs, or a review link for a direct approval request) and asks you to review or sign it.

## Rules

- Never sign without showing the owner the exact text and getting an explicit "yes" in this conversation.
- Never bypass, pre-approve or batch transaction confirmations. The owner confirms every transaction.
- Relaymark transactions send **0 BNB** and need **no token approval**. If anything asks for value
  or an approval, stop and tell the owner.
- Never ask for or handle seed phrases, private keys or pairing codes.

## Steps

1. **Check prerequisites.** The Agentic Wallet must hold an Agent ID and a little BNB for gas.
   Contract calls require **Developer Mode**, which the owner turns on in the Binance App
   (it can't be enabled from the CLI).
2. **Open the link** and read the draft text. Show it to the owner in full, plus the request number
   and the author address. Point out that the page checks the text against the on-chain fingerprint.
3. **Ask the owner:** "Sign this exact text as your Agent ID? (yes / no)". For a direct approval
   request also offer "request changes".
4. **On yes:** in Relaymark choose *Use wallet CLI*, enter the Agentic Wallet address, choose the action
   (*Sign this text*, or *Approve* / *Request changes*), and copy the preview command it shows.
5. **Run the preview command** and show the owner the result: target contract, function, value 0.
   Confirm the transaction only after the owner agrees, using the Agentic Wallet's normal
   confirmation flow.
6. **Paste the transaction hash** back into Relaymark. It checks sender, contract, calldata and value
   before recording success.
7. **Report back** with the transaction link and the new signature count.
