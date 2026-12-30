import { Link } from "react-router-dom";
import type { BlogPost } from "../types";
import CodeBlock from "../components/CodeBlock";

const post: BlogPost = {
  slug: "ipsec-route-repair",
  title: "IPsec is up. Why is traffic still timing out?",
  description:
    "Trace a broken Linux route in both directions, repair a missing XFRM path and tell a routing failure from a closed port or a proxy error.",
  category: "Networking",
  date: "December 2026",
  readTime: "5 min read",
  tags: ["IPsec", "Linux", "XFRM", "Routing", "Nginx"],
  featured: true,
  content: (
    <>
      <p>
        A request hangs after a reboot. The VPN dashboard says “established”.
        You restart the tunnel, watch it reconnect and get exactly the same
        timeout. Where did the packet go?
      </p>
      <p>
        Start with a single request. Write down which host sends it, which
        private address should answer and which port the service uses. Then
        follow the reply back. A missing route on the receiving host can look
        exactly like a dropped request on the sending host.
      </p>
      <blockquote>
        This walkthrough covers Linux route-based IPsec with XFRM interfaces and
        a pair of IPv4 host addresses. Replace every uppercase placeholder
        before using a command. LOCAL_IP and REMOTE_IP are the inner addresses
        as seen from the machine you’re on.
      </blockquote>

      <h2>Ask Linux where the packet will go</h2>
      <CodeBlock
        language="bash"
        code={`ip -br addr
ip route get REMOTE_IP
ip route get REMOTE_IP from LOCAL_IP
ip rule show
ip route show table all`}
      />
      <p>
        Read the first lookup before forcing a source. Look for the device after{" "}
        <code>dev</code> and the source after <code>src</code>. If the
        destination appears as <code>local</code> on <code>lo</code>, you’re
        testing your own machine. A fast ping in that case tells you nothing
        about the tunnel.
      </p>
      <p>
        For a host route through an XFRM device, expect something like this.
      </p>
      <CodeBlock language="text" code="REMOTE_IP dev ipsecNAME src LOCAL_IP" />
      <p>
        If the ordinary default gateway wins, check whether the host route
        disappeared or a higher-priority rule selected another table. A
        policy-based VPN can legitimately use the physical interface. Confirm
        the VPN design before changing routes.
      </p>

      <h2>Match the interface to the tunnel</h2>
      <CodeBlock
        language="bash"
        code={`ip -d link show type xfrm
swanctl --list-sas
ip xfrm policy`}
      />
      <p>
        “Established” describes the IKE session. Find the installed CHILD_SA
        carrying the two addresses. Compare its traffic selectors and
        directional interface IDs with the local policies and the XFRM device.
        The IDs are local to each host. Different ends can use different
        numbers.
      </p>
      <p>
        If the device is missing, a route pointing at it will fail. Restore it
        through the network configuration that owns it. For a manually managed
        link with one shared inbound and outbound ID, the equivalent steps are
        below. Use the ID from the local configuration and check that the
        address is unused.
      </p>
      <CodeBlock
        language="bash"
        code={`ip link add ipsecNAME type xfrm if_id INTERFACE_ID
ip addr add LOCAL_IP/32 dev ipsecNAME
ip link set dev ipsecNAME up`}
      />

      <h2>Repair the smallest affected route</h2>
      <p>
        First capture the existing entry so you can restore it. For a confirmed
        missing or incorrect host route in the main table, run the following
        with network administration privileges.
      </p>
      <CodeBlock
        language="bash"
        code={`ip route show table main exact REMOTE_IP/32
ip route replace REMOTE_IP/32 dev ipsecNAME src LOCAL_IP
ip route get REMOTE_IP`}
      />
      <p>
        The /32 targets one destination. The source is the preferred address for
        locally generated traffic. If policy routing selects a different table,
        correct that table instead. Leave the default route and the path to the
        outer VPN peer alone.
      </p>
      <p>
        Now switch to the other machine. Swap the two addresses, use its own
        interface name and repeat the lookup. Only repair that side if the
        lookup is wrong. To undo a new entry, delete that specific host route.
        If you replaced a previous entry, restore its recorded settings.
      </p>

      <h2>Follow one request and its reply</h2>
      <p>
        Record both sets of CHILD_SA counters, send one test, then read the
        counters again. Compare changes on the same association because a rekey
        starts fresh counters.
      </p>
      <CodeBlock
        language="bash"
        code={`ping -c 3 REMOTE_IP
nc -zv -w 5 REMOTE_IP SERVICE_PORT
swanctl --list-sas`}
      />
      <ul>
        <li>
          <strong>No outbound change.</strong> Check the selected source,
          routing table, interface ID and outbound selector.
        </li>
        <li>
          <strong>The peer receives packets but sends none.</strong> Check its
          return route, local address and input firewall. ICMP may be filtered
          independently.
        </li>
        <li>
          <strong>Ping works but TCP times out.</strong> Check the intended port
          on the receiving host. Look for repeated SYN packets and whether any
          SYN-ACK comes back.
        </li>
        <li>
          <strong>Connection refused.</strong> Check for a missing listener, a
          loopback-only binding or an explicit reject rule.
        </li>
      </ul>
      <CodeBlock
        language="bash"
        code={`# On the receiving host during the test
ss -lntp
tcpdump -ni ipsecNAME -c 6 'host PEER_IP and tcp port SERVICE_PORT'`}
      />
      <p>
        A listener bound to loopback can be intentional. If a reverse proxy owns
        the private endpoint, test the proxy from the peer and test the
        application locally. Opening the application port publicly would bypass
        that boundary.
      </p>

      <h2>Read a gateway error one hop at a time</h2>
      <p>
        A proxy can accept a connection and still return a 502. Check the
        timestamp and the upstream address in its error log. A timeout while
        connecting points to a different stage than a timeout while reading a
        response. A refusal on the local upstream calls for a check of the
        application process and its bind address.
      </p>
      <CodeBlock
        language="bash"
        code={`# For an HTTP service, use the expected virtual host and path
curl --max-time 5 -i -H 'Host: SERVICE_HOST' http://REMOTE_IP:PROXY_PORT/HEALTH_PATH
# On the proxy, check its local HTTP upstream
curl --max-time 5 -i http://localhost:APP_PORT/HEALTH_PATH`}
      />
      <p>
        Test each eligible upstream and then the normal client URL. A single
        healthy response can hide a second broken path.
      </p>

      <h2>Make the repair survive a restart</h2>
      <p>
        A shell command changes the running route table. Find what creates the
        interface at boot. Keep the address and route in that same network
        manager or tunnel lifecycle hook, with the route installed after the
        device and address exist. Check for cleanup scripts that remove a shared
        route when an old association expires.
      </p>
      <p>
        During a maintenance window, verify the lookup and the service after a
        reconnect, a rekey and a reboot. Keep a separate management session
        available. The useful success criterion is a real request completing in
        both directions.
      </p>
      <p>
        <Link to="/practice/ipsec-route-repair">Try the routing lab</Link>.
        Remove only the return route, inspect both hosts and repair it. Then
        block TCP and compare the ping results.
      </p>
      <p>
        References ·{" "}
        <a href="https://docs.strongswan.org/docs/latest/features/routeBasedVpn.html">
          strongSwan XFRM interfaces
        </a>{" "}
        ·{" "}
        <a href="https://man7.org/linux/man-pages/man8/ip-route.8.html">
          Linux ip-route manual
        </a>
      </p>
    </>
  ),
};
export default post;
