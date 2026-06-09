from typing import Any

from web3 import Web3

from config.settings import get_settings


class BlockchainClient:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.web3 = Web3(
            Web3.HTTPProvider(
                self.settings.mantle_rpc_url,
                request_kwargs={"timeout": self.settings.rpc_timeout_seconds},
            )
        )

    def is_connected(self) -> bool:
        return self.web3.is_connected()

    def latest_block(self) -> int:
        return self.web3.eth.block_number

    def get_block(self, block_number: int, full_transactions: bool = True) -> dict[str, Any]:
        return dict(self.web3.eth.get_block(block_number, full_transactions=full_transactions))

    def native_amount(self, value_wei: int) -> float:
        return float(self.web3.from_wei(value_wei, "ether"))


blockchain = BlockchainClient()
